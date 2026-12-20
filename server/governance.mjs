// Yönetişim: şirketlerin canlı sistemlerinde çalışırken sektörde kabul görmüş üç denetim mekanizması.
//  1) Değiştirilemez denetim kaydı — site başına SHA-256 hash zinciri; her kayıt bir öncekinin özetini içerir, zincir doğrulanabilir
//     ve zincir başı e-postayla giden raporlarda dışarıya sabitlenir.
//  2) Bulgu yaşam döngüsü ve SLA — açık → düzeltiliyor → doğrulama bekliyor → kapandı; kabul edilen risk (gerekçe + bitiş tarihi),
//     yanlış pozitif (gerekçe), yeniden taramada geri gelen bulgu yeniden açılır; önem derecesine göre kapatma süresi.
//  3) Değişiklik yönetimi (ITIL 4 change enablement) — standart (önceden onaylı: yalnız geliştirme dalında), normal (dört göz:
//     talep edenden farklı, e-postası doğrulanmış bir yetkili onaylar) ve acil (hemen uygulanır, sonradan onay); somut geri alma planı,
//     uygulama penceresi ve uygulama sonrası gözden geçirme.
import crypto from "node:crypto";
import Core from "../skills/core-playbooks.js";

const jp = (t, d) => { try { return JSON.parse(t); } catch { return d; } };
const clip = (v, n) => String(v ?? "").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").slice(0, n);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const sha = (t) => crypto.createHash("sha256").update(String(t)).digest("hex");
export const DEFAULT_SLA = { kritik: 7, yuksek: 30, orta: 90, dusuk: 180 };
const OPEN = ["acik", "duzeltiliyor", "yeniden-acildi"];
const DEEP_ONLY = (id) => /^exp|^cors/.test(id);
const APPROVER_ROLES = ["Yönetici", "BT sorumlusu", "Güvenlik sorumlusu"];
const DEV_ONLY = new Set(["branch", "write_file", "commit"]); // canlıya dokunmayan, geliştirme dalında kalan işler
export const STATUS_TR = { acik: "Açık", duzeltiliyor: "Düzeltiliyor", "yeniden-acildi": "Yeniden açıldı", dogrulama: "Doğrulama bekliyor", kapandi: "Kapandı", kabul: "Kabul edilen risk", yanlis: "Yanlış pozitif" };
export const CHANGE_TR = { "onay-bekliyor": "Onay bekliyor", onaylandi: "Onaylandı", reddedildi: "Reddedildi", uygulaniyor: "Uygulanıyor", uygulandi: "Uygulandı", basarisiz: "Başarısız", "geri-alindi": "Geri alındı", kapandi: "Kapandı", iptal: "İptal edildi" };
const TYPE_TR = { standart: "Standart (önceden onaylı)", normal: "Normal (onaylı)", acil: "Acil" };
const page = (title, body) => `<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${esc(title)}</title>
<style>body{margin:0;background:#f4f4f1;color:#1d1d1b;font:15px/1.55 -apple-system,Segoe UI,Roboto,Arial,sans-serif}main{max-width:680px;margin:0 auto;padding:32px 18px}h1{font-size:24px;margin:6px 0 12px}
table{width:100%;border-collapse:collapse;background:#fff;border:1px solid #deded6;border-radius:10px}td{padding:8px 10px;border-bottom:1px solid #ecece6;vertical-align:top}td:first-child{color:#6b6b63;width:34%}
pre{white-space:pre-wrap;background:#fff;border:1px solid #deded6;border-radius:10px;padding:10px;font:13px/1.5 ui-monospace,Menlo,monospace}textarea{width:100%;min-height:80px;font:inherit;padding:8px;border-radius:8px;border:1px solid #c9c9c0;box-sizing:border-box}
.row{display:flex;gap:10px;margin-top:12px;flex-wrap:wrap}button{font:inherit;font-weight:700;padding:11px 18px;border-radius:10px;border:0;cursor:pointer}.ok{background:#2b8a3e;color:#fff}.no{background:#c92a2a;color:#fff}.muted{color:#6b6b63}.brand{font-weight:800}.brand i{font-style:normal;background:#e4ff3d;padding:0 6px;border-radius:4px}</style></head><body><main><div class="brand"><i>gitmapp</i> Değişiklik onayı</div>${body}</main></body></html>`;

export function registerGovernance({ db, route, need, HttpErr, rid, core, mailTo, apiBase }) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS audit_log(id INTEGER PRIMARY KEY AUTOINCREMENT, site_id TEXT NOT NULL, at TEXT NOT NULL, actor TEXT, action TEXT NOT NULL, detail TEXT, prev TEXT NOT NULL, hash TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS audit_site ON audit_log(site_id, id);
    CREATE TABLE IF NOT EXISTS gov_policy(site_id TEXT PRIMARY KEY, sla TEXT, require_cr INTEGER DEFAULT 0, updated TEXT DEFAULT (datetime('now')));
    CREATE TABLE IF NOT EXISTS gov_findings(id TEXT PRIMARY KEY, site_id TEXT NOT NULL, fkey TEXT NOT NULL, kind TEXT, sev TEXT, title TEXT, detail TEXT, fix TEXT, status TEXT NOT NULL,
      first_seen TEXT, last_seen TEXT, due_at TEXT, resolved_at TEXT, clean INTEGER DEFAULT 0, owner TEXT, reason TEXT, accept_until TEXT, updated TEXT, UNIQUE(site_id, fkey));
    CREATE TABLE IF NOT EXISTS gov_changes(id TEXT PRIMARY KEY, site_id TEXT NOT NULL, user_id TEXT NOT NULL, title TEXT NOT NULL, type TEXT NOT NULL, risk TEXT NOT NULL, reason TEXT, plan TEXT,
      tasks TEXT, rollback TEXT NOT NULL, window_start TEXT, window_end TEXT, status TEXT NOT NULL, approver_id TEXT, approver_name TEXT, approver_email TEXT, token TEXT UNIQUE,
      decided_at TEXT, decision TEXT, decision_note TEXT, task_ids TEXT, applied_at TEXT, finished_at TEXT, review TEXT, outcome TEXT, created TEXT DEFAULT (datetime('now')));
    CREATE INDEX IF NOT EXISTS gov_changes_site ON gov_changes(site_id, created);
  `);
  const q = (s) => db.prepare(s);
  const now = () => new Date().toISOString();
  const actorOf = (u) => (u ? { id: u.id, name: u.name || u.email } : { id: null, name: "Sistem" });

  // ---------- 1) Denetim kaydı (hash zinciri) ----------
  const digest = (r) => sha([r.prev, r.site_id, r.at, r.actor, r.action, r.detail].join("|"));
  function append(siteId, actor, action, detail = {}) {
    const prev = q("SELECT hash FROM audit_log WHERE site_id=? ORDER BY id DESC LIMIT 1").get(siteId)?.hash || "GENESIS";
    const row = { site_id: siteId, at: now(), actor: typeof actor === "string" ? actor : JSON.stringify(actor || {}), action, detail: JSON.stringify(detail || {}), prev };
    row.hash = digest(row);
    q("INSERT INTO audit_log(site_id,at,actor,action,detail,prev,hash) VALUES(?,?,?,?,?,?,?)").run(row.site_id, row.at, row.actor, row.action, row.detail, row.prev, row.hash);
    return row.hash;
  }
  function verify(siteId) {
    let prev = "GENESIS", n = 0;
    for (const r of q("SELECT * FROM audit_log WHERE site_id=? ORDER BY id").iterate(siteId)) {
      n++;
      if (r.prev !== prev || digest(r) !== r.hash) return { ok: false, count: n, brokenAt: r.id, at: r.at, head: null };
      prev = r.hash;
    }
    return { ok: true, count: n, head: n ? prev : null };
  }
  core.hooks.audit = append;

  // ---------- Politika ----------
  const policy = (siteId) => { const p = q("SELECT * FROM gov_policy WHERE site_id=?").get(siteId); return { sla: { ...DEFAULT_SLA, ...jp(p?.sla, {}) }, requireCr: !!p?.require_cr }; };
  route("GET", "/api/gov/sites/:id/policy", ({ user, params }) => { core.own(user, params.id); return { ...policy(params.id), defaults: DEFAULT_SLA, approverRoles: APPROVER_ROLES }; });
  route("PUT", "/api/gov/sites/:id/policy", ({ user, params, body }) => {
    const s = core.own(user, params.id); const cur = policy(s.id); const sla = { ...cur.sla };
    for (const k of Object.keys(DEFAULT_SLA)) if (body.sla && body.sla[k] != null) { const v = Math.round(+body.sla[k]); need(v >= 1 && v <= 365, 400, "Süre 1–365 gün olmalı"); sla[k] = v; }
    need(sla.kritik <= sla.yuksek && sla.yuksek <= sla.orta && sla.orta <= sla.dusuk, 400, "Daha önemli bulgunun süresi daha kısa olmalı");
    const requireCr = body.requireCr == null ? cur.requireCr : body.requireCr === true;
    q("INSERT INTO gov_policy(site_id,sla,require_cr) VALUES(?,?,?) ON CONFLICT(site_id) DO UPDATE SET sla=excluded.sla, require_cr=excluded.require_cr, updated=datetime('now')").run(s.id, JSON.stringify(sla), requireCr ? 1 : 0);
    append(s.id, actorOf(user), "politika", { sla, requireCr }); return policy(s.id);
  });

  // ---------- 2) Bulgu yaşam döngüsü ----------
  const dueFor = (siteId, sev, from = Date.now()) => new Date(from + (policy(siteId).sla[sev] || 180) * 864e5).toISOString();
  function sync(site, kind, rep) {
    const at = now(); const seen = new Set();
    const tracked = rep.findings.filter((f) => f.sev !== "bilgi");
    for (const f of tracked) {
      const fkey = kind + ":" + f.id; seen.add(fkey);
      const row = q("SELECT * FROM gov_findings WHERE site_id=? AND fkey=?").get(site.id, fkey);
      if (!row) {
        q("INSERT INTO gov_findings(id,site_id,fkey,kind,sev,title,detail,fix,status,first_seen,last_seen,due_at,updated) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)").run(rid(), site.id, fkey, kind, f.sev, f.title, clip(f.detail, 400), clip(f.fix, 600), "acik", at, at, dueFor(site.id, f.sev), at);
        append(site.id, actorOf(null), "bulgu.yeni", { fkey, sev: f.sev, title: f.title });
      } else if (["dogrulama", "kapandi"].includes(row.status)) {
        q("UPDATE gov_findings SET status='yeniden-acildi', last_seen=?, clean=0, resolved_at=NULL, due_at=?, sev=?, title=?, updated=? WHERE id=?").run(at, dueFor(site.id, f.sev), f.sev, f.title, at, row.id);
        append(site.id, actorOf(null), "bulgu.yeniden-acildi", { fkey, sev: f.sev });
      } else if (row.status === "kabul" && row.accept_until && row.accept_until < at) {
        q("UPDATE gov_findings SET status='acik', last_seen=?, reason=NULL, accept_until=NULL, due_at=?, updated=? WHERE id=?").run(at, dueFor(site.id, f.sev), at, row.id);
        append(site.id, actorOf(null), "bulgu.kabul-suresi-doldu", { fkey });
      } else q("UPDATE gov_findings SET last_seen=?, clean=0, sev=?, title=?, detail=?, fix=? WHERE id=?").run(at, f.sev, f.title, clip(f.detail, 400), clip(f.fix, 600), row.id);
    }
    // Bu taramada görünmeyen açık bulgular: iki temiz taramada kapanır (derin bulgular yalnız derin taramada değerlendirilir)
    for (const row of q("SELECT * FROM gov_findings WHERE site_id=? AND kind=? AND status IN ('acik','duzeltiliyor','yeniden-acildi','dogrulama')").all(site.id, kind)) {
      if (seen.has(row.fkey) || (kind === "scan" && DEEP_ONLY(row.fkey.slice(5)) && !rep.deep)) continue;
      const clean = row.clean + 1;
      if (clean >= 2) { q("UPDATE gov_findings SET status='kapandi', clean=?, resolved_at=?, updated=? WHERE id=?").run(clean, at, at, row.id); append(site.id, actorOf(null), "bulgu.kapandi", { fkey: row.fkey, sev: row.sev, ontime: at <= row.due_at }); }
      else { q("UPDATE gov_findings SET status='dogrulama', clean=?, updated=? WHERE id=?").run(clean, at, row.id); append(site.id, actorOf(null), "bulgu.dogrulama", { fkey: row.fkey }); }
    }
  }
  core.hooks.onScan = sync;
  const pubF = (f) => ({ id: f.id, kind: f.kind, sev: f.sev, title: f.title, detail: f.detail, fix: f.fix, status: f.status, statusTr: STATUS_TR[f.status], firstSeen: f.first_seen, lastSeen: f.last_seen,
    dueAt: f.due_at, overdue: OPEN.includes(f.status) && f.due_at < now(), resolvedAt: f.resolved_at, owner: f.owner, reason: f.reason, acceptUntil: f.accept_until, clean: f.clean });
  // Metrikler: açıklar, süresi geçenler, SLA uyumu, ortalama kapatma süresi (MTTR, gün), kabul edilen riskler
  function findingMetrics(siteIds, since) {
    if (!siteIds.length) return { open: {}, openTotal: 0, overdue: 0, closed: 0, slaPct: null, mttrDays: null, accepted: [], falsePositive: 0, aging: {} };
    const ph = siteIds.map(() => "?").join(","); const all = q(`SELECT * FROM gov_findings WHERE site_id IN (${ph})`).all(...siteIds); const t = now();
    const open = all.filter((f) => OPEN.includes(f.status) || f.status === "dogrulama");
    const closed = all.filter((f) => f.status === "kapandi" && (!since || f.resolved_at >= since));
    const days = (a, b) => (Date.parse(b) - Date.parse(a)) / 864e5;
    const aging = { "0-7": 0, "8-30": 0, "31-90": 0, "90+": 0 }; for (const f of open) { const d = days(f.first_seen, t); aging[d <= 7 ? "0-7" : d <= 30 ? "8-30" : d <= 90 ? "31-90" : "90+"]++; }
    return { open: open.reduce((a, f) => ((a[f.sev] = (a[f.sev] || 0) + 1), a), {}), openTotal: open.length, overdue: open.filter((f) => f.due_at < t).length, closed: closed.length,
      slaPct: closed.length ? Math.round((closed.filter((f) => f.resolved_at <= f.due_at).length / closed.length) * 100) : null,
      mttrDays: closed.length ? Math.round((closed.reduce((a, f) => a + days(f.first_seen, f.resolved_at), 0) / closed.length) * 10) / 10 : null,
      accepted: all.filter((f) => f.status === "kabul").map((f) => ({ site: f.site_id, title: f.title, sev: f.sev, reason: f.reason, until: f.accept_until, owner: f.owner })),
      falsePositive: all.filter((f) => f.status === "yanlis").length, aging };
  }
  route("GET", "/api/gov/sites/:id/findings", ({ user, params }) => {
    const s = core.own(user, params.id);
    const list = q("SELECT * FROM gov_findings WHERE site_id=? ORDER BY CASE status WHEN 'yeniden-acildi' THEN 0 WHEN 'acik' THEN 1 WHEN 'duzeltiliyor' THEN 2 WHEN 'dogrulama' THEN 3 WHEN 'kabul' THEN 4 WHEN 'yanlis' THEN 5 ELSE 6 END, due_at").all(s.id);
    return { findings: list.map(pubF), metrics: findingMetrics([s.id]), policy: policy(s.id) };
  });
  route("POST", "/api/gov/findings/:id", ({ user, params, body }) => {
    need(user, 401, "Giriş yapın"); const f = q("SELECT * FROM gov_findings WHERE id=?").get(params.id); need(f, 404, "Bulgu bulunamadı"); core.own(user, f.site_id);
    const act = String(body.action || ""); const reason = clip(body.reason, 500).trim(); const at = now();
    if (act === "duzeltiliyor") { need(OPEN.includes(f.status), 400, "Bulgu açık değil"); q("UPDATE gov_findings SET status='duzeltiliyor', owner=?, updated=? WHERE id=?").run(clip(body.owner, 80).trim() || user.name || user.email, at, f.id); }
    else if (act === "kabul") {
      need(reason.length >= 15, 400, "Kabul gerekçesi en az 15 karakter olmalı (iş gerekçesi ve telafi edici önlem)");
      const until = new Date(String(body.until || "")); need(!isNaN(until) && until > new Date() && until - Date.now() <= 365 * 864e5, 400, "Kabul bitiş tarihi bugünden sonra ve en fazla 1 yıl içinde olmalı");
      need(f.sev !== "kritik" || reason.length >= 40, 400, "Kritik bulguda risk kabulü için ayrıntılı gerekçe (en az 40 karakter) gerekli");
      q("UPDATE gov_findings SET status='kabul', reason=?, accept_until=?, owner=?, updated=? WHERE id=?").run(reason, until.toISOString(), user.name || user.email, at, f.id);
    } else if (act === "yanlis") { need(reason.length >= 10, 400, "Yanlış pozitif gerekçesi gerekli"); q("UPDATE gov_findings SET status='yanlis', reason=?, owner=?, updated=? WHERE id=?").run(reason, user.name || user.email, at, f.id); }
    else if (act === "ac") { need(["kabul", "yanlis", "kapandi"].includes(f.status), 400, "Bulgu zaten açık"); q("UPDATE gov_findings SET status='acik', reason=NULL, accept_until=NULL, resolved_at=NULL, clean=0, due_at=?, updated=? WHERE id=?").run(dueFor(f.site_id, f.sev), at, f.id); }
    else throw new HttpErr(400, "İşlem geçersiz");
    append(f.site_id, actorOf(user), "bulgu." + act, { fkey: f.fkey, sev: f.sev, reason: reason || undefined, until: body.until || undefined });
    return { finding: pubF(q("SELECT * FROM gov_findings WHERE id=?").get(f.id)) };
  });
  const govTimer = setInterval(() => { const t = now(); for (const f of q("SELECT * FROM gov_findings WHERE status='kabul' AND accept_until < ?").all(t)) { q("UPDATE gov_findings SET status='acik', reason=NULL, accept_until=NULL, due_at=?, updated=? WHERE id=?").run(dueFor(f.site_id, f.sev), t, f.id); append(f.site_id, actorOf(null), "bulgu.kabul-suresi-doldu", { fkey: f.fkey }); } }, 3600_000); govTimer.unref();

  // ---------- 3) Değişiklik yönetimi ----------
  const pubC = (c, withToken) => ({ id: c.id, siteId: c.site_id, title: c.title, type: c.type, typeTr: TYPE_TR[c.type], risk: c.risk, reason: c.reason, plan: c.plan, tasks: jp(c.tasks, []), rollback: c.rollback,
    windowStart: c.window_start, windowEnd: c.window_end, status: c.status, statusTr: CHANGE_TR[c.status], approver: c.approver_name || c.approver_email, decidedAt: c.decided_at, decision: c.decision, decisionNote: c.decision_note,
    taskIds: jp(c.task_ids, []), appliedAt: c.applied_at, finishedAt: c.finished_at, review: c.review, outcome: c.outcome, created: c.created, emergency: c.type === "acil", postApprovalPending: c.type === "acil" && !c.decided_at });
  const decideUrl = (c) => apiBase + "/api/gov/changes/decide/" + c.token;
  function askApproval(c, site, user, retro) {
    mailTo(c.approver_email, "degisiklik-onay", { title: (retro ? "Acil değişiklik onayı: " : "Değişiklik onayı: ") + c.title, subject: "Gitmapp: " + (retro ? "uygulanan acil değişikliği" : "değişikliği") + " onaylayın — " + c.title,
      intro: `${user.name || user.email}, “${site.name}” için ${retro ? "acil olarak uygulanan bir değişikliğin sonradan onayını" : "bir değişikliğin onayını"} istiyor. Planı ve geri alma adımlarını inceleyip onaylayın ya da reddedin.`,
      rows: [["Tür", TYPE_TR[c.type]], ["Risk", c.risk], ["İşlem sayısı", String(jp(c.tasks, []).length)], ["Uygulama penceresi", c.window_start ? new Date(c.window_start).toLocaleString("tr-TR") + " – " + new Date(c.window_end).toLocaleString("tr-TR") : "Belirtilmedi"]],
      button: "İncele ve karar ver", url: decideUrl(c), foot: "Bu e-postayı, değişiklik onaylayıcısı olarak tanımlandığınız için aldınız. Bağlantı yalnız size özeldir; paylaşmayın." });
  }
  route("GET", "/api/gov/sites/:id/changes", ({ user, params }) => {
    const s = core.own(user, params.id);
    const approvers = q("SELECT id,name,email,role FROM report_recipients WHERE user_id=? AND confirmed_at IS NOT NULL AND (site_id IS NULL OR site_id=?)").all(user.id, s.id).filter((x) => APPROVER_ROLES.includes(x.role) && x.email !== String(user.email || "").toLowerCase());
    return { changes: q("SELECT * FROM gov_changes WHERE site_id=? ORDER BY created DESC LIMIT 50").all(s.id).map((c) => pubC(c)), approvers, policy: policy(s.id) };
  });
  route("POST", "/api/gov/sites/:id/changes", ({ user, params, body }) => {
    const s = core.own(user, params.id); need(s.method !== "gitmapp", 400, "Gitmapp uygulamaları Stüdyo'dan değiştirilir");
    const type = ["standart", "normal", "acil"].includes(body.type) ? body.type : "normal"; const risk = ["dusuk", "orta", "yuksek"].includes(body.risk) ? body.risk : "orta";
    const title = clip(body.title, 120).trim(); need(title.length >= 5, 400, "Başlık gerekli");
    const rollback = clip(body.rollback, 2000).trim();
    need(rollback.length >= 30 && !/^(gerekirse |gerektiğinde )?geri al(ınır)?\.?$/i.test(rollback), 400, "Geri alma planı somut olmalı (en az 30 karakter): hangi komut/dal/yedekle, kim, ne kadar sürede");
    const tasks = (Array.isArray(body.tasks) ? body.tasks : []).slice(0, 10).map((t) => ({ type: String(t?.type || ""), args: t?.args && typeof t.args === "object" ? Object.fromEntries(Object.entries(t.args).map(([k, v]) => [k, clip(v, k === "content" ? 1_000_000 : 300)])) : {} }));
    need(tasks.length, 400, "En az bir işlem ekleyin"); need(tasks.every((t) => Core.tasks[t.type]?.write), 400, "Değişiklik talebine yalnız değişiklik yapan işlemler eklenir");
    if (type === "standart") need(risk === "dusuk" && tasks.every((t) => DEV_ONLY.has(t.type)), 400, "Standart değişiklik yalnız düşük riskli ve geliştirme dalında kalan işler (dal aç, dosya yaz, commit) için kullanılır; push, pull ve komutlar normal değişiklik ister");
    let ws = null, we = null;
    if (body.windowStart || body.windowEnd) { ws = new Date(body.windowStart); we = new Date(body.windowEnd); need(!isNaN(ws) && !isNaN(we) && we > ws && we - ws <= 14 * 864e5, 400, "Uygulama penceresi geçersiz (en fazla 14 gün)"); ws = ws.toISOString(); we = we.toISOString(); }
    let ap = null;
    if (type !== "standart") {
      ap = q("SELECT * FROM report_recipients WHERE id=? AND user_id=? AND confirmed_at IS NOT NULL").get(String(body.approverId || ""), user.id);
      need(ap, 400, "Onaylayıcı seçin: Raporlar › Yetkililer'de e-postasını onaylamış Yönetici, BT sorumlusu ya da Güvenlik sorumlusu");
      need(APPROVER_ROLES.includes(ap.role), 400, "Onaylayıcının rolü Yönetici, BT sorumlusu ya da Güvenlik sorumlusu olmalı");
      need(ap.email !== String(user.email || "").toLowerCase(), 400, "Dört göz ilkesi: talep eden kendi değişikliğini onaylayamaz");
      need(!ap.site_id || ap.site_id === s.id, 400, "Onaylayıcı bu siteye tanımlı değil");
    }
    const id = "CR-" + rid(6).toUpperCase(); const status = type === "normal" ? "onay-bekliyor" : "onaylandi";
    q(`INSERT INTO gov_changes(id,site_id,user_id,title,type,risk,reason,plan,tasks,rollback,window_start,window_end,status,approver_id,approver_name,approver_email,token,decided_at,decision)
      VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(id, s.id, user.id, title, type, risk, clip(body.reason, 1000) || null, clip(body.plan, 3000) || null, JSON.stringify(tasks), rollback, ws, we, status,
      ap?.id || null, ap?.name || null, ap?.email || null, crypto.randomBytes(24).toString("base64url"), type === "standart" ? now() : null, type === "standart" ? "standart" : null);
    const c = q("SELECT * FROM gov_changes WHERE id=?").get(id);
    append(s.id, actorOf(user), "degisiklik.talep", { change: id, type, risk, tasks: tasks.map((t) => t.type), approver: ap?.email || null });
    if (type === "normal") askApproval(c, s, user, false);
    return { change: pubC(c) };
  });
  const decisionPage = (c, done) => {
    const site = core.siteById(c.site_id) || { name: "?" }; const tasks = jp(c.tasks, []);
    const rows = [["Değişiklik", c.id + " · " + c.title], ["Site", site.name + (site.url ? " · " + site.url : "")], ["Tür / risk", TYPE_TR[c.type] + " · " + c.risk], ["Gerekçe", c.reason || "—"],
      ["İşlemler", tasks.map((t) => (Core.tasks[t.type]?.name || t.type) + (t.args.branch ? " · dal " + t.args.branch : "") + (t.args.path ? " · " + t.args.path : "") + (t.args.name ? " · " + t.args.name : "")).join("<br>") || "—"],
      ["Uygulama penceresi", c.window_start ? new Date(c.window_start).toLocaleString("tr-TR") + " – " + new Date(c.window_end).toLocaleString("tr-TR") : "Belirtilmedi"]];
    return page("Değişiklik onayı", `<h1>${esc(c.title)}</h1><table>${rows.map(([k, v]) => `<tr><td>${esc(k)}</td><td>${k === "İşlemler" ? v.split("<br>").map(esc).join("<br>") : esc(v)}</td></tr>`).join("")}</table>
      ${c.plan ? `<h3>Uygulama planı</h3><pre>${esc(c.plan)}</pre>` : ""}<h3>Geri alma planı</h3><pre>${esc(c.rollback)}</pre>
      ${done ? `<p><b>${esc(done)}</b></p>` : c.decision && c.decision !== "standart" ? `<p>Bu değişiklik için karar verildi: <b>${esc(c.decision === "onay" ? "Onaylandı" : "Reddedildi")}</b> (${esc(new Date(c.decided_at).toLocaleString("tr-TR"))}).</p>` :
      `<form method="post"><label>Not (ret için zorunlu)<textarea name="not" maxlength="500"></textarea></label><div class="row"><button class="ok" name="karar" value="onay">Onaylıyorum</button><button class="no" name="karar" value="ret">Reddediyorum</button></div>
      <p class="muted">Kararınız değiştirilemez denetim kaydına adınız ve zamanla yazılır.</p></form>`}`);
  };
  const html = (res, code, body) => { res.writeHead(code, { "Content-Type": "text/html; charset=utf-8", "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'", "X-Robots-Tag": "noindex", "Referrer-Policy": "no-referrer", "Cache-Control": "no-store" }); res.end(body); return null; };
  route("GET", "/api/gov/changes/decide/:token", ({ res, params }) => { const c = q("SELECT * FROM gov_changes WHERE token=?").get(String(params.token)); return c ? html(res, 200, decisionPage(c)) : html(res, 404, page("Bulunamadı", "<h1>Bağlantı geçersiz</h1>")); });
  route("POST", "/api/gov/changes/decide/:token", ({ res, params, body }) => {
    const c = q("SELECT * FROM gov_changes WHERE token=?").get(String(params.token)); if (!c) return html(res, 404, page("Bulunamadı", "<h1>Bağlantı geçersiz</h1>"));
    const karar = body.karar === "onay" ? "onay" : body.karar === "ret" ? "ret" : null; const not = clip(body.not, 500).trim();
    if (!karar) return html(res, 400, decisionPage(c, "Karar seçilmedi."));
    if (c.decision && c.decision !== "standart") return html(res, 409, decisionPage(c));
    if (karar === "ret" && not.length < 5) return html(res, 400, decisionPage(c, "Ret için kısa bir gerekçe yazın."));
    const retro = c.type === "acil";
    const status = karar === "onay" ? (retro ? c.status : "onaylandi") : retro ? c.status : "reddedildi";
    q("UPDATE gov_changes SET decision=?, decision_note=?, decided_at=?, status=? WHERE id=?").run(karar, not || null, now(), status, c.id);
    append(c.site_id, { id: null, name: (c.approver_name || "") + " <" + c.approver_email + ">" }, "degisiklik." + (karar === "onay" ? "onay" : "ret") + (retro ? "-sonradan" : ""), { change: c.id, note: not || undefined });
    const owner = q("SELECT email,name FROM users WHERE id=?").get(c.user_id);
    if (owner) mailTo(owner.email, "degisiklik-karar", { title: (karar === "onay" ? "Değişiklik onaylandı: " : "Değişiklik reddedildi: ") + c.title, intro: `${c.approver_name || c.approver_email} kararını verdi.${not ? " Not: " + not : ""}${karar === "onay" && !retro ? " Artık uygulayabilirsiniz." : ""}`, rows: [["Değişiklik", c.id]] });
    return html(res, 200, decisionPage(q("SELECT * FROM gov_changes WHERE id=?").get(c.id), karar === "onay" ? "Teşekkürler, onayınız kaydedildi." : "Teşekkürler, ret kararınız kaydedildi."));
  });
  const ownC = (user, id) => { need(user, 401, "Giriş yapın"); const c = q("SELECT * FROM gov_changes WHERE id=?").get(id); need(c, 404, "Değişiklik bulunamadı"); core.own(user, c.site_id); return c; };
  route("POST", "/api/gov/changes/:id/apply", ({ user, params }) => {
    const c = ownC(user, params.id); const s = core.siteById(c.site_id);
    need(c.status === "onaylandi", 400, c.status === "onay-bekliyor" ? "Onaylayıcının kararı bekleniyor" : "Bu değişiklik uygulanamaz (" + CHANGE_TR[c.status] + ")");
    if (c.window_start) { const t = now(); need(t >= c.window_start && t <= c.window_end, 400, "Uygulama penceresinin dışındasınız: " + new Date(c.window_start).toLocaleString("tr-TR") + " – " + new Date(c.window_end).toLocaleString("tr-TR")); }
    q("UPDATE gov_changes SET status='uygulaniyor', applied_at=? WHERE id=?").run(now(), c.id);
    const ids = [];
    try { for (const t of jp(c.tasks, [])) ids.push(core.queue(user, s, t.type, t.args, true, c.id).id); }
    catch (e) { q("UPDATE gov_changes SET status='basarisiz', task_ids=?, finished_at=? WHERE id=?").run(JSON.stringify(ids), now(), c.id); append(s.id, actorOf(user), "degisiklik.basarisiz", { change: c.id, error: e.message }); throw e; }
    q("UPDATE gov_changes SET task_ids=? WHERE id=?").run(JSON.stringify(ids), c.id);
    append(s.id, actorOf(user), "degisiklik.uygula", { change: c.id, tasks: ids });
    if (c.type === "acil" && !c.decided_at && c.approver_email) askApproval(c, s, user, true);
    return { change: pubC(q("SELECT * FROM gov_changes WHERE id=?").get(c.id)) };
  });
  core.hooks.onTaskDone = (t) => {
    if (!t.change_id) return; const c = q("SELECT * FROM gov_changes WHERE id=? AND status='uygulaniyor'").get(t.change_id); if (!c) return;
    const ids = jp(c.task_ids, []); const rows = ids.map((id) => core.taskRow(id)); if (!rows.length || rows.some((r) => r?.status !== "bitti")) return;
    const ok = rows.every((r) => r.ok); q("UPDATE gov_changes SET status=?, finished_at=? WHERE id=?").run(ok ? "uygulandi" : "basarisiz", now(), c.id);
    append(c.site_id, actorOf(null), "degisiklik." + (ok ? "uygulandi" : "basarisiz"), { change: c.id, failed: rows.filter((r) => !r.ok).map((r) => r.type) });
  };
  core.hooks.beforeWrite = (user, s, type, changeId) => {
    const p = policy(s.id); if (!p.requireCr && !changeId) return;
    need(changeId, 428, "Bu sitede değişiklik talebi zorunlu: işlemi bir değişiklik talebi (Değişiklikler sekmesi) üzerinden uygulayın");
    const c = q("SELECT * FROM gov_changes WHERE id=? AND site_id=?").get(changeId, s.id); need(c && c.status === "uygulaniyor", 409, "Değişiklik talebi uygulama aşamasında değil");
    need(jp(c.tasks, []).some((t) => t.type === type), 409, "Bu işlem değişiklik talebinde yok");
  };
  route("POST", "/api/gov/changes/:id/rollback", ({ user, params, body }) => {
    const c = ownC(user, params.id); need(["uygulandi", "basarisiz", "uygulaniyor"].includes(c.status), 400, "Geri alma yalnız uygulanmış değişiklikte işaretlenir");
    const note = clip(body.note, 800).trim(); need(note.length >= 10, 400, "Geri almada ne yapıldığını yazın");
    q("UPDATE gov_changes SET status='geri-alindi', finished_at=COALESCE(finished_at,?), review=? WHERE id=?").run(now(), note, c.id); append(c.site_id, actorOf(user), "degisiklik.geri-alindi", { change: c.id, note });
    return { change: pubC(q("SELECT * FROM gov_changes WHERE id=?").get(c.id)) };
  });
  route("POST", "/api/gov/changes/:id/review", ({ user, params, body }) => {
    const c = ownC(user, params.id); need(["uygulandi", "basarisiz", "geri-alindi"].includes(c.status), 400, "Gözden geçirme uygulamadan sonra yapılır");
    const review = clip(body.review, 2000).trim(); need(review.length >= 20, 400, "Gözden geçirme notu en az 20 karakter: hedefe ulaşıldı mı, sorun oldu mu, ne öğrenildi");
    const outcome = ["basarili", "sorunlu", "geri-alindi"].includes(body.outcome) ? body.outcome : c.status === "uygulandi" ? "basarili" : "sorunlu";
    q("UPDATE gov_changes SET status='kapandi', review=?, outcome=? WHERE id=?").run(review, outcome, c.id); append(c.site_id, actorOf(user), "degisiklik.kapandi", { change: c.id, outcome });
    return { change: pubC(q("SELECT * FROM gov_changes WHERE id=?").get(c.id)) };
  });
  route("POST", "/api/gov/changes/:id/cancel", ({ user, params }) => {
    const c = ownC(user, params.id); need(["onay-bekliyor", "onaylandi"].includes(c.status), 400, "Yalnız uygulanmamış değişiklik iptal edilir");
    q("UPDATE gov_changes SET status='iptal' WHERE id=?").run(c.id); append(c.site_id, actorOf(user), "degisiklik.iptal", { change: c.id }); return { change: pubC(q("SELECT * FROM gov_changes WHERE id=?").get(c.id)) };
  });
  function changeMetrics(siteIds, since) {
    if (!siteIds.length) return { total: 0, byType: {}, successPct: null, emergency: 0, pendingApproval: 0, list: [] };
    const ph = siteIds.map(() => "?").join(","); const list = q(`SELECT * FROM gov_changes WHERE site_id IN (${ph}) AND created>=? ORDER BY created DESC`).all(...siteIds, since || "0");
    const done = list.filter((c) => ["uygulandi", "basarisiz", "geri-alindi", "kapandi"].includes(c.status));
    const good = done.filter((c) => c.status === "uygulandi" || (c.status === "kapandi" && c.outcome === "basarili"));
    return { total: list.length, byType: list.reduce((a, c) => ((a[c.type] = (a[c.type] || 0) + 1), a), {}), successPct: done.length ? Math.round((good.length / done.length) * 100) : null,
      emergency: list.filter((c) => c.type === "acil").length, pendingApproval: list.filter((c) => c.status === "onay-bekliyor" || (c.type === "acil" && !c.decided_at)).length, list: list.map((c) => pubC(c)) };
  }

  // ---------- Denetim kaydı uç noktaları ----------
  route("GET", "/api/gov/sites/:id/audit", ({ user, params, url }) => {
    const s = core.own(user, params.id); const lim = Math.min(200, +url.searchParams.get("limit") || 100);
    return { verify: verify(s.id), entries: q("SELECT id,at,actor,action,detail,hash,prev FROM audit_log WHERE site_id=? ORDER BY id DESC LIMIT ?").all(s.id, lim).map((r) => ({ ...r, actor: jp(r.actor, { name: r.actor }), detail: jp(r.detail, {}) })) };
  });
  return { append, verify, findingMetrics, changeMetrics, policy, close: () => clearInterval(govTimer) };
}
