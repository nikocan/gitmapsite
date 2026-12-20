// v6.14 Ajan filosu: Core agent'ın kurulu olduğu her sunucu tek merkezden izlenir ve yönetilir.
//
// İki rol aynı modülde:
//   Merkez (hub)  → ajanları kaydeder, her ajana tek seferlik bağlantı kodu verir; ajanlardan gelen sinyali
//                   (çalışma süresi, sürüm, ayarlar, kurallar, açık bulgular), olay kaydını ve ekran görüntülerini saklar;
//                   yöneticinin komutlarını kuyruğa alır ve bir sonraki sinyalde ajana iletir.
//   Ajan (client) → kendi Core agent durumunu ve yeni olaylarını belirli aralıkla merkeze gönderir (POST /api/fleet/report),
//                   dönen komutları yalnız beyaz listeden (FLEET_OPS) ve kendi kurallarıyla uygular, sonucu bir sonraki
//                   sinyalde bildirir. Her sunucu kendini “Bu sunucu” (yerel) olarak da filoda görür.
//
// Güvenlik: ajan anahtarı yalnız özetiyle (sha256) saklanır, iptal edilebilir ve yenilenebilir; bağlantı kodu sunucuda
// şifreli tutulur. Merkezden para, hesap, yayın ya da müşteriye giden iş tetiklenemez: komut listesi tarama, otomatik
// aç/kapat, kural ayarı ve bulgu kararından ibarettir; “Uygula” yalnız ajanın kendi tanımlı işi (“do”) için geçerlidir.
// Giden metinlerde e-posta adresleri maskelenir. Merkez adresi https olmalıdır (yalnız yerel testte http).
import crypto from "node:crypto";
import os from "node:os";
import { RULES } from "./core-agent.mjs";
import { registerPerms, CAPS, PROFILES } from "./fleet-perms.mjs";

const sha = (s) => crypto.createHash("sha256").update(String(s)).digest("hex");
export const maskEmail = (t) => String(t ?? "").replace(/([A-Za-z0-9._%+-])[A-Za-z0-9._%+-]*@([A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,})/g, "$1***@$2");
const clip = (t, n) => maskEmail(t).slice(0, n);
const iso = (d) => d.toISOString().replace("T", " ").slice(0, 19);
const ts = (s) => (s ? new Date(String(s).replace(" ", "T") + "Z").getTime() : 0);

// Merkezden gönderilebilen komutlar (beyaz liste)
export const FLEET_OPS = {
  scan: "Şimdi tara",
  auto_on: "Güvenli işleri otomatik yapmayı aç",
  auto_off: "Güvenli işleri otomatik yapmayı kapat",
  rule_mute: "Kuralı sustur",
  rule_unmute: "Kuralı yeniden aç",
  rule_auto_on: "Kuralın otomatiğini aç",
  rule_auto_off: "Kuralın otomatiğini kapat",
  decide: "Bulguya karar ver",
};
const DECISIONS = { done: "çözüldü", dismiss: "ertelendi", false_alarm: "yanlış alarm", apply: "uygulandı" };
const SHOT_MIME = { "image/png": [0x89, 0x50], "image/jpeg": [0xff, 0xd8], "image/webp": [0x52, 0x49] };
const SHOT_MAX = 700 * 1024;

export function commandLabel(op, args = {}) {
  const base = FLEET_OPS[op] || op;
  if (op === "decide") return `Bulgu #${args.finding}: ${DECISIONS[args.decision] || args.decision}`;
  if (op.startsWith("rule_")) return `${base} (${args.rule})`;
  return base;
}

// Ajan tarafı: komutu yerel Core agent'ta uygular. Merkeze güvenmez; her şeyi yeniden denetler.
export function runFleetCommand(core, cmd, by = "merkez") {
  const a = cmd.args || {}; const via = ` (merkezden: ${by})`;
  switch (cmd.op) {
    case "scan": { const r = core.scan("merkezden istenen"); return `Tarama tamam: ${r.opened} yeni bulgu, ${r.autoDone} otomatik iş`; }
    case "auto_on": case "auto_off": core.setAuto(cmd.op === "auto_on", via); return cmd.op === "auto_on" ? "Güvenli işler yeniden otomatik" : "Otomatik işler kapatıldı; her iş onaya sunulacak";
    case "rule_mute": case "rule_unmute": core.setRule(String(a.rule), { muted: cmd.op === "rule_mute" }, via); return cmd.op === "rule_mute" ? "Kural susturuldu" : "Kural yeniden açıldı";
    case "rule_auto_on": case "rule_auto_off": core.setRule(String(a.rule), { auto: cmd.op === "rule_auto_on" }, via); return cmd.op === "rule_auto_on" ? "Kuralın otomatiği açıldı" : "Kuralın otomatiği kapatıldı";
    case "decide": {
      const f = core.finding(Number(a.finding)); if (!f) throw new Error("Bu bulgu ajanda yok");
      if (f.status !== "acik") throw new Error("Bulgu zaten kapanmış");
      if (!DECISIONS[a.decision]) throw new Error("Geçersiz karar");
      const act = JSON.parse(f.action || "null");
      // merkezden “Uygula” yalnız güvenli işte; müşteri adına iş (ör. paylaşım) ve bağlantılı iş o sunucuda onaylanır
      if (a.decision === "apply" && (act?.kind !== "do" || RULES[f.rule]?.risk !== "safe")) throw new Error("Bu iş yalnız o sunucunun kendi yönetim panelinde onaylanır");
      const r = core.decide(f.id, a.decision, String(a.note || "").slice(0, 400), `${by} (merkez)`);
      return r.result || `“${f.title}” ${DECISIONS[a.decision]}`;
    }
    default: throw new Error("Bu komut tanımlı değil");
  }
}

export const encodeCode = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
export function decodeCode(code) {
  let o; try { o = JSON.parse(Buffer.from(String(code).trim(), "base64url").toString("utf8")); } catch { return null; }
  if (!o || typeof o.hub !== "string" || !/^gfa_[a-z0-9]+_[A-Za-z0-9_-]{20,}$/.test(String(o.token))) return null;
  let u; try { u = new URL(o.hub); } catch { return null; }
  const local = ["127.0.0.1", "localhost", "::1"].includes(u.hostname);
  if (u.protocol !== "https:" && !(u.protocol === "http:" && local)) return null;
  return { hub: u.origin, token: o.token, name: String(o.name || "").slice(0, 60) };
}

export function registerFleet({ db, route, need, core, dev = null, onUsage = () => {}, usageOf = () => null, encKey = (s) => s, decKey = (s) => s, version = () => "0.0.0", hubUrl = "", now = () => new Date(), env = process.env, fetchImpl = (...a) => fetch(...a) }) {
  db.exec(`CREATE TABLE IF NOT EXISTS fleet_agents(id TEXT PRIMARY KEY, name TEXT, env TEXT, token_hash TEXT, created TEXT DEFAULT (datetime('now')), first_seen TEXT, last_seen TEXT, host TEXT, version TEXT, started TEXT, uptime INTEGER, interval_s INTEGER, auto INTEGER, last_scan TEXT, scan_min INTEGER, counts TEXT, rules TEXT, open TEXT, cursor INTEGER DEFAULT 0, reports INTEGER DEFAULT 0, online_s INTEGER DEFAULT 0, revoked INTEGER DEFAULT 0, note TEXT);
    CREATE TABLE IF NOT EXISTS fleet_events(id INTEGER PRIMARY KEY AUTOINCREMENT, agent_id TEXT, remote_id INTEGER, created TEXT, kind TEXT, rule TEXT, text TEXT, UNIQUE(agent_id, remote_id, created));
    CREATE INDEX IF NOT EXISTS fleet_events_agent ON fleet_events(agent_id, id);
    CREATE TABLE IF NOT EXISTS fleet_shots(id INTEGER PRIMARY KEY AUTOINCREMENT, agent_id TEXT, created TEXT DEFAULT (datetime('now')), title TEXT, mime TEXT, data BLOB, bytes INTEGER);
    CREATE TABLE IF NOT EXISTS fleet_cmds(id INTEGER PRIMARY KEY AUTOINCREMENT, agent_id TEXT, op TEXT, args TEXT, label TEXT, by TEXT, created TEXT DEFAULT (datetime('now')), status TEXT DEFAULT 'bekliyor', sent TEXT, done TEXT, result TEXT);
    CREATE TABLE IF NOT EXISTS fleet_outbox(id INTEGER PRIMARY KEY AUTOINCREMENT, created TEXT DEFAULT (datetime('now')), title TEXT, mime TEXT, data BLOB);`);
  const q = (sql) => db.prepare(sql);
  for (const col of ["dev_project", "app", "site_url"]) if (!q("PRAGMA table_info(fleet_agents)").all().some((c) => c.name === col)) db.exec(`ALTER TABLE fleet_agents ADD COLUMN ${col} TEXT`);
  // v6.18: uygulama kimliği (ajanın içinde çalıştığı uygulama: ad, canlı adres, asistan, teknoloji, özellikler)
  const httpsUrl = (u) => { try { const x = new URL(String(u)); return x.protocol === "https:" || ["127.0.0.1", "localhost"].includes(x.hostname) ? x.origin : ""; } catch { return ""; } };
  const appOf = (raw) => { const a = raw && typeof raw === "object" ? raw : {}; return { name: clip(a.name, 60), url: httpsUrl(a.url), assistant: clip(a.assistant, 60), stack: clip(a.stack, 120), version: clip(a.version, 40),
    features: (Array.isArray(a.features) ? a.features : []).slice(0, 30).map((f) => (typeof f === "string" ? { name: clip(f, 60), desc: "" } : { name: clip(f?.name, 60), desc: clip(f?.desc, 160) })).filter((f) => f.name) }; };
  const setting = (k, d = null) => { const r = q("SELECT v FROM server_settings WHERE k=?").get("fleet_" + k); return r ? r.v : d; };
  const setSetting = (k, v) => v == null ? q("DELETE FROM server_settings WHERE k=?").run("fleet_" + k) : q("INSERT INTO server_settings(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v").run("fleet_" + k, String(v));
  const fleetLog = (agentId, kind, text) => q("INSERT INTO fleet_events(agent_id,remote_id,created,kind,rule,text) VALUES(?,NULL,?,?,?,?)").run(agentId, iso(now()), kind, "gelistirme", clip(text, 500));
  const perms = registerPerms({ db, need, now, log: fleetLog });
  const INTERVAL = Math.max(1000, +env.FLEET_MS || 120000);
  const startedAt = new Date(now().getTime() - Math.round(process.uptime() * 1000));
  const LOCAL = "yerel";
  q("INSERT OR IGNORE INTO fleet_agents(id,name,env) VALUES(?,?,?)").run(LOCAL, "Bu sunucu", env.FLEET_ENV || (env.NODE_ENV === "production" ? "canli" : "yerel"));
  // v6.16: yetki çerçevesine geçiş — yetkisi tanımlanmamış ajan en az yetkiyle başlar (geliştirmesi açıksa Geliştirici profili)
  for (const a of q("SELECT id, dev_project FROM fleet_agents").all()) if (!perms.hasAny(a.id)) perms.applyProfile(a.id, a.dev_project ? "gelistirici" : "izleme", "Yetki çerçevesine geçiş");

  // ---- Ajan raporu (yerel ya da uzak) ----
  function buildReport(cursor) {
    const st = core.state(); const logMax = db.prepare("SELECT COALESCE(MAX(id),0) m FROM core_log").get().m;
    return {
      version: version(), host: os.hostname(), started: iso(startedAt), uptime: Math.round(process.uptime()), interval: Math.round(INTERVAL / 1000),
      settings: { auto: st.settings.auto, lastScan: st.settings.lastScan, intervalMin: st.settings.intervalMin }, counts: st.counts,
      rules: st.rules.map((r) => ({ id: r.id, name: r.name, area: r.area, risk: r.risk, open: r.open, muted: r.muted, auto: r.auto, weight: r.weight, lastCheck: r.lastCheck, checkError: r.checkError })),
      open: st.open.slice(0, 30).map((f) => ({ id: f.id, rule: f.rule, ruleName: f.ruleName, area: f.area, level: f.level, risk: f.risk, title: clip(f.title, 200), detail: clip(f.detail, 500), created: f.created, seen: f.seen, canApply: f.action?.kind === "do" && f.risk === "safe", applyLabel: f.action?.kind === "do" && f.risk === "safe" ? f.action.label : null })),
      logMax, log: (cursor > logMax ? core.logSince(0, 200) : core.logSince(cursor, 200)).map((l) => ({ id: l.id, created: l.created, kind: l.kind, rule: l.rule, text: clip(l.text, 500) })),
    };
  }

  function storeShot(agentId, s) {
    const mime = String(s?.mime || "image/png"); need(SHOT_MIME[mime], 400, "Ekran görüntüsü PNG, JPEG ya da WebP olmalı");
    const buf = Buffer.from(String(s.data || "").replace(/^data:[^,]+,/, ""), "base64");
    need(buf.length > 16 && buf.length <= SHOT_MAX, 400, "Ekran görüntüsü en çok 700 KB olabilir");
    need(SHOT_MIME[mime].every((b, i) => buf[i] === b), 400, "Ekran görüntüsü dosyası bozuk");
    q("INSERT INTO fleet_shots(agent_id,title,mime,data,bytes,created) VALUES(?,?,?,?,?,?)").run(agentId, clip(s.title || "Ekran görüntüsü", 160), mime, buf, buf.length, s.created ? String(s.created).slice(0, 19) : iso(now()));
    q("DELETE FROM fleet_shots WHERE agent_id=? AND id NOT IN (SELECT id FROM fleet_shots WHERE agent_id=? ORDER BY id DESC LIMIT 40)").run(agentId, agentId);
  }

  function ingest(agentId, r) {
    const a = q("SELECT * FROM fleet_agents WHERE id=?").get(agentId); const t = now(); const at = iso(t);
    for (const k of r.acks || []) q("UPDATE fleet_cmds SET status=?, result=?, done=? WHERE id=? AND agent_id=? AND status!='tamam'").run(k.ok ? "tamam" : "hata", clip(k.result, 300), at, Number(k.id), agentId);
    if (perms.mode(agentId, "izle.ekran") === "on") for (const s of (r.shots || []).slice(0, 3)) { try { storeShot(agentId, s); } catch { } }
    if (r.app) q("UPDATE fleet_agents SET app=? WHERE id=?").run(JSON.stringify(appOf(r.app)), agentId);
    if (Array.isArray(r.usage)) { try { onUsage(agentId, r.usage); } catch { } }
    const full = r.counts && r.rules;
    if (full) {
      const iv = Math.max(1, Math.min(3600, +r.interval || 120)); const gap = a.last_seen ? (t.getTime() - ts(a.last_seen)) / 1000 : 0;
      const add = a.last_seen && gap > 0 && gap <= Math.max(iv * 3, 90) ? Math.round(gap) : 0;
      q(`UPDATE fleet_agents SET first_seen=COALESCE(first_seen,?), last_seen=?, host=?, version=?, started=?, uptime=?, interval_s=?, auto=?, last_scan=?, scan_min=?, counts=?, rules=?, open=?, reports=reports+1, online_s=online_s+? WHERE id=?`)
        .run(at, at, clip(r.host, 80), clip(r.version, 20), clip(r.started, 19), Math.round(+r.uptime || 0), iv, r.settings?.auto ? 1 : 0, r.settings?.lastScan ? clip(r.settings.lastScan, 19) : null, Math.round(+r.settings?.intervalMin || 0) || null,
          JSON.stringify(r.counts), JSON.stringify((r.rules || []).slice(0, 60)), JSON.stringify((r.open || []).slice(0, 30)), add, agentId);
      let cursor = a.cursor; if (+r.logMax < cursor) cursor = 0; // ajanın kaydı sıfırlandıysa baştan al
      for (const l of (r.log || []).slice(0, 200)) {
        q("INSERT OR IGNORE INTO fleet_events(agent_id,remote_id,created,kind,rule,text) VALUES(?,?,?,?,?,?)").run(agentId, Number(l.id), clip(l.created, 19), clip(l.kind, 20), l.rule ? clip(l.rule, 40) : null, clip(l.text, 500));
        cursor = Math.max(cursor, Number(l.id) || 0);
      }
      q("UPDATE fleet_agents SET cursor=? WHERE id=?").run(cursor, agentId);
      q("DELETE FROM fleet_events WHERE agent_id=? AND id < (SELECT COALESCE(MIN(id),0) FROM (SELECT id FROM fleet_events WHERE agent_id=? ORDER BY id DESC LIMIT 3000))").run(agentId, agentId);
    }
    const cmds = perms.mode(agentId, "merkez.komut") === "on" ? q("SELECT id, op, args, by FROM fleet_cmds WHERE agent_id=? AND status='bekliyor' ORDER BY id LIMIT 10").all(agentId) : [];
    for (const c of cmds) q("UPDATE fleet_cmds SET status='gonderildi', sent=? WHERE id=?").run(at, c.id);
    let pendingBridge = 0;
    try {
      pendingBridge = Number(q("SELECT COUNT(*) n FROM fleet_agent_messages WHERE agent_id=? AND role='user' AND status='ajan_bekliyor'").get(agentId)?.n || 0)
        + Number(q("SELECT COUNT(*) n FROM fleet_agent_orders WHERE agent_id=? AND status='onaylandi_kuyrukta'").get(agentId)?.n || 0);
    } catch {}
    return { ok: true, cursor: q("SELECT cursor FROM fleet_agents WHERE id=?").get(agentId).cursor, interval: Math.round(INTERVAL / 1000), cmds: cmds.map((c) => ({ id: c.id, op: c.op, args: JSON.parse(c.args || "{}"), by: c.by })), pendingBridge };
  }

  const exec = (cmds, by) => cmds.map((c) => { try { return { id: c.id, ok: true, result: runFleetCommand(core, c, c.by || by) }; } catch (e) { return { id: c.id, ok: false, result: e.message }; } });

  // Yerel: bu sunucunun kendi Core agent'ı filoda “Bu sunucu” olarak görünür; komutları hemen uygulanır.
  function localTick() {
    const a = q("SELECT cursor FROM fleet_agents WHERE id=?").get(LOCAL);
    const out = ingest(LOCAL, buildReport(a.cursor));
    if (out.cmds.length) ingest(LOCAL, { acks: exec(out.cmds, "merkez") });
    return out;
  }

  // ---- Merkez uçları ----
  const lastHit = new Map(); // ajan başına son tam sinyal zamanı (ms), aşırı sık sinyali keser
  const authAgent = (req) => {
    const m = String(req.headers.authorization || "").match(/^Bearer (gfa_([a-z0-9]+)_[A-Za-z0-9_-]{20,})$/);
    need(m, 401, "Ajan anahtarı eksik");
    const a = q("SELECT * FROM fleet_agents WHERE id=?").get(m[2]);
    const ok = a && a.token_hash && !a.revoked && crypto.timingSafeEqual(Buffer.from(sha(m[1])), Buffer.from(a.token_hash));
    need(ok, 401, "Ajan anahtarı geçersiz ya da iptal edildi");
    return a;
  };
  route("POST", "/api/fleet/report", ({ req, body }) => {
    const a = authAgent(req); const t = Date.now();
    need(perms.mode(a.id, "izle.sinyal") === "on", 403, "Bu projenin sinyal gönderme yetkisi kapalı");
    need(!body.counts || t - (lastHit.get(a.id) || 0) >= 200, 429, "Çok sık sinyal"); if (body.counts) lastHit.set(a.id, t);
    if (body.name && !a.name) q("UPDATE fleet_agents SET name=? WHERE id=?").run(clip(body.name, 60), a.id);
    return ingest(a.id, body || {});
  });

  const onlineOf = (a) => !!a.last_seen && (now().getTime() - ts(a.last_seen)) / 1000 <= Math.max((a.interval_s || 120) * 3, 90);
  const summary = (a) => {
    const counts = JSON.parse(a.counts || "null") || {};
    return {
      id: a.id, name: a.name, env: a.env, local: a.id === LOCAL, host: a.host, version: a.version, created: a.created, firstSeen: a.first_seen, lastSeen: a.last_seen,
      online: !a.revoked && onlineOf(a), revoked: !!a.revoked, started: a.started, uptime: a.uptime, onlineS: a.online_s, reports: a.reports, interval: a.interval_s,
      auto: !!a.auto, lastScan: a.last_scan, scanMin: a.scan_min, counts, note: a.note || "",
      fixes7: q("SELECT COUNT(*) n FROM fleet_events WHERE agent_id=? AND created>=datetime('now','-7 days') AND (kind='otomatik' OR kind='kapandi' OR (kind='karar' AND text LIKE '%uygulandı%'))").get(a.id).n,
      events7: q("SELECT COUNT(*) n FROM fleet_events WHERE agent_id=? AND created>=datetime('now','-7 days')").get(a.id).n,
      pending: q("SELECT COUNT(*) n FROM fleet_cmds WHERE agent_id=? AND status IN ('bekliyor','gonderildi')").get(a.id).n,
      shots: q("SELECT COUNT(*) n FROM fleet_shots WHERE agent_id=?").get(a.id).n,
      devProject: a.dev_project || null,
      app: a.app ? JSON.parse(a.app) : null, siteUrl: a.site_url || (a.app ? JSON.parse(a.app).url : "") || "",
      requests: perms.pending(a.id),
    };
  };
  const agentOr404 = (id) => { const a = q("SELECT * FROM fleet_agents WHERE id=?").get(String(id)); need(a, 404, "Ajan bulunamadı"); return a; };
  const newToken = (id) => { const token = `gfa_${id}_${crypto.randomBytes(24).toString("base64url")}`; q("UPDATE fleet_agents SET token_hash=?, revoked=0 WHERE id=?").run(sha(token), id); return token; };
  const hubOrigin = () => { const h = hubUrl || env.API_URL || ""; try { return new URL(h).origin; } catch { return ""; } };
  const codeFor = (id, name, token) => ({ token, code: encodeCode({ hub: hubOrigin(), token, name }), hub: hubOrigin() });

  function clientState() {
    const conn = readConn();
    return conn ? { connected: true, hub: conn.hub, name: conn.name, lastOk: setting("last_ok"), lastError: setting("last_error"), lastTry: setting("last_try"), interval: Math.round(INTERVAL / 1000) } : { connected: false };
  }
  function list() {
    const agents = q("SELECT * FROM fleet_agents ORDER BY (id='yerel') DESC, revoked, name").all().map(summary);
    const live = agents.filter((a) => !a.revoked);
    return {
      agents, client: clientState(), ops: FLEET_OPS, interval: Math.round(INTERVAL / 1000),
      devProjects: dev ? dev.projects().map((p) => ({ id: p.id, repo: p.repo, title: p.title || p.repo })) : [],
      profiles: PROFILES,
      totals: { requests: perms.pending(), agents: live.length, online: live.filter((a) => a.online).length, open: live.reduce((s, a) => s + (a.counts.open || 0), 0), high: live.reduce((s, a) => s + (a.counts.high || 0), 0), fixes7: live.reduce((s, a) => s + a.fixes7, 0) },
    };
  }
  function detail(id, kind) {
    const a = agentOr404(id);
    const K = { duzeltme: "kind IN ('otomatik','kapandi') OR (kind='karar' AND text LIKE '%uygulandı%')", bulgu: "kind='bulgu'", karar: "kind IN ('karar','ogrenme')", merkez: "text LIKE '%merkez%'", hata: "kind='hata'", tarama: "kind='tarama'" };
    return {
      agent: { ...summary(a), rules: JSON.parse(a.rules || "[]"), open: JSON.parse(a.open || "[]") },
      events: q(`SELECT id, remote_id, created, kind, rule, text FROM fleet_events WHERE agent_id=? ${K[kind] ? "AND (" + K[kind] + ")" : ""} ORDER BY created DESC, id DESC LIMIT 150`).all(a.id),
      shots: q("SELECT id, created, title, bytes FROM fleet_shots WHERE agent_id=? ORDER BY id DESC LIMIT 40").all(a.id),
      cmds: q("SELECT id, op, label, by, created, status, sent, done, result FROM fleet_cmds WHERE agent_id=? ORDER BY id DESC LIMIT 40").all(a.id),
      dev: devState(a),
      perms: perms.state(a.id),
      aiMonth: usageOf(a.id),
      customer: (() => { try { return a.customer_id ? q("SELECT id, company FROM portfolio_customers WHERE id=?").get(a.customer_id) || null : null; } catch { return null; } })(),
    };
  }
  route("GET", "/api/admin/fleet", () => list());
  route("POST", "/api/admin/fleet/agents", ({ body, user }) => {
    const name = String(body.name || "").trim().slice(0, 60); need(name, 400, "Ajana bir ad ver (ör. EczaB2B veya Kafe Avlu sunucusu)");
    const envName = String(body.env || "musteri").slice(0, 20);
    const rawSite = String(body.siteUrl || "").trim();
    const siteUrl = rawSite ? httpsUrl(rawSite) : "";
    need(!rawSite || siteUrl, 400, "Canlı adres https ile başlamalı");
    const devPid = String(body.devProject || "").trim();
    const devProj = devPid ? dev?.project(devPid) : null;
    need(!devPid || devProj, 400, "Kod Ajanı projesi bulunamadı");
    const reqProf = String(body.profile || "").trim();
    need(!reqProf || PROFILES[reqProf], 400, "Bilinmeyen yetki profili");
    const prof = reqProf || (devProj ? "gelistirici" : "izleme");
    const by = maskEmail(user?.name || user?.email || "Yeni proje");
    const id = crypto.randomBytes(6).toString("hex");
    q("INSERT INTO fleet_agents(id,name,env,site_url,dev_project) VALUES(?,?,?,?,?)").run(id, name, envName, siteUrl || null, devProj ? devProj.id : null);
    perms.applyProfile(id, prof, by);
    if (devProj) fleetLog(id, "ayar", `Geliştirme modu açıldı: ${devProj.repo}`);
    return { agent: summary(agentOr404(id)), ...codeFor(id, name, newToken(id)), profile: prof, devRepo: devProj ? devProj.repo : null };
  });
  route("GET", "/api/admin/fleet/agents/:id", ({ params, url }) => detail(params.id, url.searchParams.get("kind")));
  route("PUT", "/api/admin/fleet/agents/:id", ({ params, body }) => {
    const a = agentOr404(params.id);
    if (body.name != null) { const n = String(body.name).trim().slice(0, 60); need(n, 400, "Ad boş olamaz"); q("UPDATE fleet_agents SET name=? WHERE id=?").run(n, a.id); }
    if (body.env != null) q("UPDATE fleet_agents SET env=? WHERE id=?").run(String(body.env).slice(0, 20), a.id);
    if (body.note != null) q("UPDATE fleet_agents SET note=? WHERE id=?").run(String(body.note).slice(0, 300), a.id);
    if (body.siteUrl != null) { const u = String(body.siteUrl).trim() ? httpsUrl(body.siteUrl) : ""; need(!String(body.siteUrl).trim() || u, 400, "Canlı adres https ile başlamalı"); q("UPDATE fleet_agents SET site_url=? WHERE id=?").run(u || null, a.id); }
    if (body.devProject !== undefined) {
      const pid = String(body.devProject || "");
      need(!pid || dev?.project(pid), 400, "Kod Ajanı projesi bulunamadı");
      q("UPDATE fleet_agents SET dev_project=? WHERE id=?").run(pid || null, a.id);
      fleetLog(a.id, "ayar", pid ? `Geliştirme modu açıldı: ${dev.project(pid).repo}` : "Geliştirme modu kapatıldı");
      if (pid && perms.mode(a.id, "gelistir.oturum") === "off") perms.applyProfile(a.id, "gelistirici", "Geliştirme modu açıldı");
    }
    return detail(a.id);
  });
  route("POST", "/api/admin/fleet/agents/:id/rotate", ({ params }) => { const a = agentOr404(params.id); need(a.id !== LOCAL, 400, "Bu sunucunun anahtarı yok"); return codeFor(a.id, a.name, newToken(a.id)); });
  route("POST", "/api/admin/fleet/agents/:id/revoke", ({ params }) => { const a = agentOr404(params.id); need(a.id !== LOCAL, 400, "Bu sunucu iptal edilemez"); q("UPDATE fleet_agents SET revoked=1 WHERE id=?").run(a.id); q("UPDATE fleet_cmds SET status='iptal' WHERE agent_id=? AND status IN ('bekliyor','gonderildi')").run(a.id); return list(); });
  route("GET", "/api/admin/fleet/agents/:id/shots/:sid", ({ params }) => {
    const s = q("SELECT id, created, title, mime, data FROM fleet_shots WHERE agent_id=? AND id=?").get(String(params.id), Number(params.sid)); need(s, 404, "Ekran görüntüsü bulunamadı");
    return { id: s.id, created: s.created, title: s.title, src: `data:${s.mime};base64,${Buffer.from(s.data).toString("base64")}` };
  });
  route("POST", "/api/admin/fleet/agents/:id/cmd", ({ params, body, user }) => {
    const a = agentOr404(params.id); need(!a.revoked, 400, "Bu ajanın bağlantısı iptal edildi");
    const op = String(body.op || ""); need(FLEET_OPS[op], 400, "Bu komut merkezden gönderilemez");
    need(perms.mode(a.id, "merkez.komut") === "on", 400, "Bu proje merkez komutlarını kabul etmiyor (Yetkiler › Merkez komutlarını alma)");
    const args = {};
    if (op.startsWith("rule_")) { args.rule = String(body.args?.rule || "").slice(0, 40); need(args.rule, 400, "Kural seçilmedi"); }
    if (op === "decide") { args.finding = Number(body.args?.finding); args.decision = String(body.args?.decision || ""); args.note = String(body.args?.note || "").slice(0, 400); need(args.finding && DECISIONS[args.decision], 400, "Geçersiz karar"); }
    const by = maskEmail(user?.name || user?.email || "Yönetici");
    const r = q("INSERT INTO fleet_cmds(agent_id,op,args,label,by) VALUES(?,?,?,?,?)").run(a.id, op, JSON.stringify(args), commandLabel(op, args), by);
    if (a.id === LOCAL) localTick();
    return { id: Number(r.lastInsertRowid), ...detail(a.id) };
  });

  // ---- v6.15 Geliştirme modu: merkeze bağlı uygulama, kendi filo anahtarıyla Kod Ajanı oturumu açar ----
  // Ajanın yalnız kendisine bağlanan projede (dev_project) çalışabilir; oturumların yayını yine açık onay ve yeşil test ister.
  function devState(a) {
    const p = a.dev_project && dev?.project(a.dev_project);
    return { available: !!dev, projects: dev ? dev.projects() : [], project: p ? { id: p.id, repo: p.repo, title: p.title || p.repo } : null, sessions: p ? dev.sessions.list(p).filter((s) => s.source === "filo:" + a.id) : [] };
  }
  const devFor = (req) => { const a = authAgent(req); const p = a.dev_project && dev?.project(a.dev_project); need(p, 403, "Bu uygulamada geliştirme modu kapalı. Merkezdeki Ajan filosundan açılabilir."); return { a, p }; };
  const mine = (a, p, sid) => { const v = dev.sessions.view(p, sid); need(v.source === "filo:" + a.id, 404, "Geliştirme oturumu bulunamadı"); return v; };
  const wf = (a) => perms.mode(a.id, "gelistir.is_akisi") === "on";
  const capsFor = (v) => ["yayin.kod", ...(v.flags || []).map((f) => (f === "veritabani" ? "yayin.veritabani" : "yayin.hassas"))];
  const authorizePublish = (id, projectId, approved = false) => (v) => {
    const current = agentOr404(id);
    need(!current.revoked && current.dev_project === projectId, 409, "Uygulamanın bağlantısı ya da projesi değişti; yeniden yayın iste");
    const mode = perms.require(id, capsFor(v));
    need(approved || mode === "on", 409, "Yayın yetkisi değişti; merkez onayı için yeniden yayın iste");
  };
  // Merkez onayı gelince işi merkez yürütür
  async function runApproved(r, by) {
    const a = agentOr404(r.agentId); const p = a.dev_project && dev?.project(a.dev_project);
    try {
      need(!a.revoked, 409, "Uygulamanın merkez bağlantısı iptal edilmiş");
      if (["oturum", "yayin"].includes(r.kind)) {
        need(p, 409, "Projenin geliştirme modu kapalı");
        need(r.payload?.projectId === p.id, 409, "İstekten sonra bağlı proje değişti; güncel proje için yeniden istek gönder");
      }
      if (r.kind === "oturum") {
        perms.require(a.id, "gelistir.oturum");
        if (r.payload.session) mine(a, p, r.payload.session);
        const v = r.payload.session ? dev.sessions.message(p, r.payload.session, r.payload.text, { workflows: wf(a) }) : dev.sessions.create(p, r.payload.text, { page: r.payload.page, source: "filo:" + a.id, workflows: wf(a) });
        fleetLog(a.id, "gelistirme", `Merkez onayıyla başladı: ${v.title}`); perms.finish(r.id, "tamam", "Oturum: " + v.id);
      }
      else if (r.kind === "yayin") {
        mine(a, p, r.payload.session);
        need(r.payload.pr?.sha, 409, "Bu yayın isteğinde sürüm bilgisi yok; yeniden yayın iste");
        const current = await dev.sessions.review(p, r.payload.session, { expectedSha: r.payload.pr.sha });
        need(current.pr.number === r.payload.pr.number && JSON.stringify(current.flags) === JSON.stringify(r.payload.flags), 409, "Yayın kapsamı değişti; güncel değişiklikler için yeniden onay iste");
        perms.require(a.id, capsFor(current));
        const v = await dev.sessions.publish(p, r.payload.session, { confirm: r.payload.confirm, expectedSha: r.payload.pr.sha, expectedFlags: r.payload.flags, authorize: authorizePublish(a.id, p.id, true), by: `${r.payload.by || "Uygulama yöneticisi"} · merkez onayı: ${by}` });
        const result = v.status === "yayinda" ? "Yayın doğrulandı" : v.status === "birlestirildi" ? "Birleştirildi; canlı yayın doğrulanmadı" : "Yayın iş akışının sonucu bekleniyor";
        fleetLog(a.id, "karar", `Merkez onayıyla ${result.toLocaleLowerCase("tr")}: ${v.title}`); perms.finish(r.id, "tamam", result);
      }
      else if (r.kind === "yetki") { perms.set(a.id, r.cap, { mode: r.payload?.mode && CAPS[r.cap].modes.includes(r.payload.mode) ? r.payload.mode : CAPS[r.cap].modes.includes("ask") ? "ask" : "on", days: r.payload?.days, by }); perms.finish(r.id, "tamam", "Yetki verildi"); }
    } catch (e) { perms.finish(r.id, "hata", e.message); fleetLog(r.agentId, "hata", `Onaylanan iş yapılamadı: ${e.message}`); }
  }
  route("GET", "/api/fleet/permissions", ({ req }) => {
    const a = authAgent(req); const st = perms.state(a.id);
    const p = a.dev_project && dev?.project(a.dev_project);
    return { grants: st.grants, caps: st.caps, modes: st.modes, requests: st.requests, devEnabled: !!p, devRepo: p ? p.repo : null };
  });
  route("POST", "/api/fleet/permissions/request", ({ req, body }) => { const a = authAgent(req); const cap = String(body?.cap || ""); need(CAPS[cap], 400, "Bilinmeyen yetki"); return perms.request(a.id, { cap, reason: body?.reason, payload: body?.mode ? { mode: String(body.mode) } : null }); });
  route("GET", "/api/fleet/dev", ({ req }) => { const { a, p } = devFor(req); return { enabled: perms.mode(a.id, "gelistir.oturum") !== "off", project: { repo: p.repo, title: p.title || p.repo }, grants: perms.state(a.id).grants, sessions: dev.sessions.list(p).filter((x) => x.source === "filo:" + a.id) }; });
  route("POST", "/api/fleet/dev/sessions", ({ req, body }) => {
    const { a, p } = devFor(req); const text = String(body?.text || "").trim(); need(text.length >= 8, 400, "Ne istediğini biraz daha ayrıntılı yaz");
    if (perms.require(a.id, "gelistir.oturum", { use: true }) === "ask") return { status: "onay_bekliyor", request: perms.request(a.id, { cap: "gelistir.oturum", kind: "oturum", reason: `Geliştirme isteği: ${text.slice(0, 200)}`, payload: { projectId: p.id, text, page: String(body?.page || "").slice(0, 200) } }) };
    const v = dev.sessions.create(p, text, { page: body?.page, source: "filo:" + a.id, workflows: wf(a) }); fleetLog(a.id, "gelistirme", `Geliştirme başladı: ${v.title}`); return v;
  });
  route("GET", "/api/fleet/dev/sessions/:id", ({ req, params, url }) => { const { a, p } = devFor(req); mine(a, p, params.id); return dev.sessions.view(p, params.id, Math.max(0, +url.searchParams.get("after") || 0)); });
  route("POST", "/api/fleet/dev/sessions/:id/message", ({ req, params, body }) => {
    const { a, p } = devFor(req); mine(a, p, params.id); const text = String(body?.text || "").trim();
    if (perms.require(a.id, "gelistir.oturum", { use: true }) === "ask") return { status: "onay_bekliyor", request: perms.request(a.id, { cap: "gelistir.oturum", kind: "oturum", reason: `Devam isteği: ${text.slice(0, 200)}`, payload: { projectId: p.id, text, session: params.id } }) };
    const v = dev.sessions.message(p, params.id, text, { workflows: wf(a) }); fleetLog(a.id, "gelistirme", `Devam isteği: ${clip(text, 160)}`); return v;
  });
  route("POST", "/api/fleet/dev/sessions/:id/answer", ({ req, params, body }) => { const { a, p } = devFor(req); mine(a, p, params.id); perms.require(a.id, "gelistir.oturum"); return dev.sessions.answer(p, params.id, body?.answers); });
  route("POST", "/api/fleet/dev/sessions/:id/stop", ({ req, params }) => { const { a, p } = devFor(req); mine(a, p, params.id); return dev.sessions.stop(p, params.id); });
  route("POST", "/api/fleet/dev/sessions/:id/recheck", ({ req, params, body }) => {
    const { a, p } = devFor(req); mine(a, p, params.id); perms.require(a.id, "gelistir.oturum");
    return dev.sessions.recheck(p, params.id, { expectedSha: body?.expectedSha, authorize: () => {
      const current = devFor(req); need(current.a.id === a.id && current.p.id === p.id, 409, "Uygulamanın proje bağlantısı değişti; yeniden dene");
      mine(current.a, current.p, params.id); perms.require(a.id, "gelistir.oturum");
    } });
  });
  route("POST", "/api/fleet/dev/sessions/:id/publish", async ({ req, params, body }) => {
    const { a, p } = devFor(req); mine(a, p, params.id);
    const v = await dev.sessions.review(p, params.id);
    need(v.canPublish, 409, v.status === "calisiyor" ? "Ajan hâlâ çalışıyor" : "Yayına alınacak hazır bir değişiklik yok");
    const confirm = Array.isArray(body?.confirm) ? body.confirm.map(String) : []; const miss = (v.flags || []).filter((f) => !confirm.includes(f));
    need(!miss.length, 428, "Bu değişiklik " + miss.map((f) => (f === "veritabani" ? "veritabanını" : "ödeme, fatura ya da yetki dosyalarını")).join(" ve ") + " değiştiriyor; yayın için ayrıca onayla");
    const by = maskEmail(body?.by || "");
    if (perms.require(a.id, capsFor(v)) === "ask") return { status: "onay_bekliyor", request: perms.request(a.id, { cap: capsFor(v).at(-1), kind: "yayin", reason: `Yayın: ${v.title}${v.flags.length ? " (" + v.flags.join(", ") + ")" : ""}`, payload: { projectId: p.id, session: v.id, confirm, by, title: v.title, flags: v.flags, pr: v.pr } }) };
    const out = await dev.sessions.publish(p, params.id, { confirm, by, expectedSha: v.pr.sha, expectedFlags: v.flags, authorize: authorizePublish(a.id, p.id) });
    const result = out.status === "yayinda" ? "Yayın doğrulandı" : out.status === "birlestirildi" ? "Birleştirildi; canlı yayın doğrulanmadı" : "Yayın iş akışının sonucu bekleniyor";
    fleetLog(a.id, "karar", `${result}: ${out.title}${by ? " (" + by + ")" : ""}`); return out;
  });
  route("POST", "/api/fleet/dev/sessions/:id/note", ({ req, params, body }) => { const { a, p } = devFor(req); mine(a, p, params.id); need(perms.mode(a.id, "gelistir.oturum") !== "off", 403, "Bu iş için merkezden yetki gerekiyor: Geliştirme isteği gönderme"); const v = dev.sessions.note(p, params.id, { text: body?.text, author: "uygulama" }); fleetLog(a.id, "not", `Not (${v.title}): ${clip(body?.text, 200)}`); return v; });
  route("POST", "/api/fleet/dev/sessions/:id/close", async ({ req, params }) => { const { a, p } = devFor(req); mine(a, p, params.id); const v = await dev.sessions.close(p, params.id); fleetLog(a.id, "gelistirme", `Geliştirmeden vazgeçildi: ${v.title}`); return v; });
  // v6.18 Merkezden izleme ve müdahale: oturumu canlı izle, yönlendir (devam isteği), durdur, soruya yanıt ver, not bırak.
  // Yayın yine yalnız uygulamadaki istek + yetki/onay yoluyla olur; merkez burada yayın yapmaz.
  const adminSession = (id, sid) => { const a = agentOr404(id); const p = a.dev_project && dev?.project(a.dev_project); need(p, 404, "Bu ajanda geliştirme modu kapalı"); const v = dev.sessions.view(p, sid); need(v.source === "filo:" + a.id, 404, "Geliştirme oturumu bulunamadı"); return { a, p, v }; };
  const byOf = (user) => maskEmail(user?.name || user?.email || "Yönetici");
  route("GET", "/api/admin/fleet/agents/:id/sessions/:sid", ({ params, url }) => { const { p } = adminSession(params.id, params.sid); return dev.sessions.view(p, params.sid, Math.max(0, +url.searchParams.get("after") || 0)); });
  route("POST", "/api/admin/fleet/agents/:id/sessions/:sid/recheck", ({ params, body }) => {
    const { p } = adminSession(params.id, params.sid);
    return dev.sessions.recheck(p, params.sid, { expectedSha: body?.expectedSha, authorize: () => need(adminSession(params.id, params.sid).p.id === p.id, 409, "Uygulamanın proje bağlantısı değişti; yeniden dene") });
  });
  route("POST", "/api/admin/fleet/agents/:id/sessions/:sid/message", ({ params, body, user }) => { const { a, p } = adminSession(params.id, params.sid); const text = String(body?.text || "").trim(); need(text.length >= 8, 400, "Yönlendirmeyi biraz daha ayrıntılı yaz"); const v = dev.sessions.message(p, params.sid, text, { workflows: wf(a) }); fleetLog(a.id, "gelistirme", `Merkez yönlendirmesi (${byOf(user)}): ${clip(text, 200)}`); return v; });
  route("POST", "/api/admin/fleet/agents/:id/sessions/:sid/note", ({ params, body, user }) => { const { a, p } = adminSession(params.id, params.sid); const v = dev.sessions.note(p, params.sid, { text: body?.text, author: "merkez", by: byOf(user) }); fleetLog(a.id, "not", `Merkez notu (${byOf(user)}): ${clip(body?.text, 200)}`); return v; });
  route("POST", "/api/admin/fleet/agents/:id/sessions/:sid/stop", ({ params, user }) => { const { a, p } = adminSession(params.id, params.sid); const v = dev.sessions.stop(p, params.sid); fleetLog(a.id, "gelistirme", `Merkez durdurma isteği gönderdi (${byOf(user)}): ${v.title}`); return v; });
  route("POST", "/api/admin/fleet/agents/:id/sessions/:sid/answer", ({ params, body }) => { const { p } = adminSession(params.id, params.sid); return dev.sessions.answer(p, params.sid, body?.answers); });

  // Merkez: yetki tanımları ve istek kararları
  route("PUT", "/api/admin/fleet/agents/:id/grants/:cap", ({ params, body, user }) => { const a = agentOr404(params.id); perms.set(a.id, params.cap, { mode: String(body.mode || ""), limit: body.limit, days: body.days, by: maskEmail(user?.name || user?.email || "Yönetici") }); return detail(a.id); });
  route("POST", "/api/admin/fleet/agents/:id/profile", ({ params, body, user }) => { const a = agentOr404(params.id); perms.applyProfile(a.id, String(body.profile || ""), maskEmail(user?.name || user?.email || "Yönetici")); return detail(a.id); });
  route("POST", "/api/admin/fleet/requests/:rid/decide", async ({ params, body, user }) => {
    const by = maskEmail(user?.name || user?.email || "Yönetici");
    const r = perms.decide(params.rid, { approve: !!body.approve, note: body.note, by });
    if (body.approve) await runApproved(r, by);
    return detail(r.agentId);
  });

  // ---- Ajan (client) tarafı ----
  function readConn() {
    if (env.FLEET_HUB && env.FLEET_TOKEN) return decodeCode(encodeCode({ hub: env.FLEET_HUB, token: env.FLEET_TOKEN, name: env.FLEET_NAME || "" }));
    const raw = setting("conn"); if (!raw) return null;
    try { return JSON.parse(decKey(raw)); } catch { return null; }
  }
  let pendingAcks = [], timer = null, busy = false;
  async function clientTick() {
    const conn = readConn(); if (!conn || busy) return null; busy = true; setSetting("last_try", iso(now()));
    try {
      const cursor = +setting("cursor", 0) || 0; const shots = q("SELECT id, created, title, mime, data FROM fleet_outbox ORDER BY id LIMIT 3").all();
      const body = { name: conn.name, ...buildReport(cursor), acks: pendingAcks, shots: shots.map((s) => ({ created: s.created, title: s.title, mime: s.mime, data: Buffer.from(s.data).toString("base64") })) };
      const r = await fetchImpl(conn.hub + "/api/fleet/report", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + conn.token }, body: JSON.stringify(body), signal: AbortSignal.timeout(15000) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) {
        const msg = r.status === 401 ? "Merkez bu ajanı tanımıyor ya da anahtarı iptal edildi. Merkezden yeni bağlantı kodu al." : (j.error || "Merkez yanıt vermedi (" + r.status + ")");
        if (setting("last_error") !== msg) core.log("hata", "Merkeze sinyal gönderilemedi: " + msg);
        setSetting("last_error", msg); return { ok: false, error: msg };
      }
      pendingAcks = []; for (const s of shots) q("DELETE FROM fleet_outbox WHERE id=?").run(s.id);
      setSetting("cursor", j.cursor || 0); setSetting("last_ok", iso(now()));
      if (setting("last_error")) { core.log("ayar", "Merkezle bağlantı yeniden kuruldu"); setSetting("last_error", null); }
      if (j.cmds?.length) { pendingAcks = exec(j.cmds, "merkez"); busy = false; setTimeout(() => clientTick().catch(() => { }), 300).unref?.(); }
      return { ok: true, cmds: j.cmds?.length || 0 };
    } catch (e) {
      const msg = "Merkeze ulaşılamadı: " + (e.name === "TimeoutError" ? "zaman aşımı" : e.cause?.code || e.message);
      if (setting("last_error") !== msg) core.log("hata", msg); setSetting("last_error", msg); return { ok: false, error: msg };
    } finally { busy = false; }
  }

  route("PUT", "/api/admin/fleet/connect", async ({ body }) => {
    const conn = decodeCode(body.code); need(conn, 400, "Bağlantı kodu geçersiz. Merkezdeki Ajan filosu sayfasından kodu yeniden kopyala.");
    need(!(env.FLEET_HUB && env.FLEET_TOKEN), 409, "Bu sunucunun merkez bağlantısı sunucu ayarlarından geliyor.");
    setSetting("conn", encKey(JSON.stringify(conn))); setSetting("cursor", 0); setSetting("last_error", null); setSetting("last_ok", null);
    const r = await clientTick();
    if (!r?.ok) { setSetting("conn", null); need(false, 400, "Merkeze bağlanılamadı. " + (r?.error || "")); }
    core.log("ayar", `Bu sunucu merkeze bağlandı (${new URL(conn.hub).host})`);
    return list();
  });
  route("DELETE", "/api/admin/fleet/connect", () => { if (setting("conn")) core.log("ayar", "Merkez bağlantısı kesildi"); setSetting("conn", null); setSetting("last_error", null); setSetting("last_ok", null); return list(); });
  // Bu sunucuda alınan ekran görüntüsü (ör. arayüz denetimi): yerelde saklanır, merkeze bağlıysa bir sonraki sinyalle gider
  route("POST", "/api/admin/fleet/shots", ({ body }) => {
    const items = Array.isArray(body.shots) ? body.shots.slice(0, 6) : [body]; let n = 0;
    for (const s of items) {
      storeShot(LOCAL, s);
      if (readConn()) { const row = q("SELECT title, mime, data FROM fleet_shots WHERE agent_id=? ORDER BY id DESC LIMIT 1").get(LOCAL); q("INSERT INTO fleet_outbox(title,mime,data) VALUES(?,?,?)").run(row.title, row.mime, row.data); q("DELETE FROM fleet_outbox WHERE id NOT IN (SELECT id FROM fleet_outbox ORDER BY id DESC LIMIT 20)").run(); }
      n++;
    }
    core.log("ayar", `${n} ekran görüntüsü eklendi${readConn() ? "; merkeze gönderilecek" : ""}`);
    return { ok: true, received: n };
  });

  const firstTimer = setTimeout(() => { try { localTick(); } catch { } clientTick().catch(() => { }); }, Math.min(INTERVAL, +env.FLEET_FIRST_MS || 5000)); firstTimer.unref?.();
  timer = setInterval(() => { try { localTick(); } catch { } clientTick().catch(() => { }); }, INTERVAL); timer.unref?.();
  const requireBridgeCommand = id => perms.require(id, "merkez.komut");
  return { ingest, localTick, clientTick, buildReport, list, detail, LOCAL, requireBridgeCommand, close: () => { clearTimeout(firstTimer); clearInterval(timer); } };
}
