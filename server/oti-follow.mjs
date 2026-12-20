import { randomUUID } from "node:crypto";
import { sendDotPush } from "./dot-push.mjs";

const day = 86400000;
const states = {
  running: "Çalışıyor", done: "Tamamlandı", canceled: "Durduruldu", cancelled: "Durduruldu",
  interrupted: "Yarıda kaldı", error: "Tamamlanamadı", failed: "Başarısız", blocked: "İstek engellendi",
  needs_attention: "Kontrol gerekiyor", waiting: "Yanıt bekliyor", waiting_ci: "Testler bekleniyor",
  pr_ready: "İncelemeye hazır", merged: "Birleştirildi", deployed: "Yayımlandı", deploy_failed: "Yayın başarısız",
  gave_up: "Yardım gerekiyor", due: "Zamanı geldi", digest: "Günlük özet", started: "İstek başladı"
};

// Only identifiers and state enter the outbox. Project titles stay behind authentication.
export function registerOtiFollow({ db, route, need, clock, encKey, decKey, pushKey, fetchImpl, isAdmin, reconcileJob }) {
  const q = sql => db.prepare(sql);
  const has = (table, column) => q("SELECT 1 FROM pragma_table_info(?) WHERE name=?").get(table, column);
  db.exec(`
    CREATE TABLE IF NOT EXISTS oti_preferences(
      uid TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      memo TEXT, daily INTEGER, due INTEGER, enabled INTEGER NOT NULL DEFAULT 1
    );
    CREATE INDEX IF NOT EXISTS oti_daily ON oti_preferences(due);
    CREATE TABLE IF NOT EXISTS oti_events(
      id TEXT PRIMARY KEY, uid TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      source TEXT NOT NULL, ref TEXT NOT NULL, state TEXT NOT NULL, at INTEGER NOT NULL,
      summary TEXT, seen INTEGER NOT NULL DEFAULT 0
    );
    CREATE INDEX IF NOT EXISTS oti_feed ON oti_events(uid,at DESC);
    CREATE TABLE IF NOT EXISTS oti_delivery(
      event TEXT REFERENCES oti_events(id) ON DELETE CASCADE,
      device TEXT REFERENCES dot_push_devices(endpoint) ON DELETE CASCADE,
      next INTEGER NOT NULL, attempts INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(event,device)
    );
    CREATE INDEX IF NOT EXISTS oti_due ON oti_delivery(next);
    CREATE TRIGGER IF NOT EXISTS oti_notify AFTER INSERT ON oti_events BEGIN
      INSERT OR IGNORE INTO oti_delivery(event,device,next)
        SELECT NEW.id,endpoint,NEW.at FROM dot_push_devices WHERE user_id=NEW.uid AND NEW.source!='reminder';
      DELETE FROM oti_events WHERE uid=NEW.uid AND id IN
        (SELECT id FROM oti_events WHERE uid=NEW.uid ORDER BY at DESC,rowid DESC LIMIT -1 OFFSET 100);
    END;
  `);
  const studio = has("ai_jobs","label"), agent = has("agent_runs","owner_id");
  const studioError = has("ai_jobs","error"), studioResult = has("ai_jobs","result"), studioKind = has("ai_jobs","kind");
  const watch = (table, owner, source, column, condition, state, ref="NEW.id") => db.exec(`
    CREATE TRIGGER IF NOT EXISTS oti_follow_${table} AFTER UPDATE OF ${column} ON ${table}
    WHEN NEW.${column} IS NOT OLD.${column} AND (${condition}) BEGIN
      INSERT INTO oti_events(id,uid,source,ref,state,at)
        SELECT lower(hex(randomblob(16))),id,'${source}',${ref},${state},CAST(unixepoch('subsec')*1000 AS INTEGER)
        FROM users WHERE id=NEW.${owner} AND NOT EXISTS
          (SELECT 1 FROM oti_preferences WHERE uid=NEW.${owner} AND enabled=0);
    END;`);
  if (studio) {
    watch("ai_jobs","user_id","studio","status","NEW.status!='running'",`CASE
      WHEN (CASE WHEN json_valid(NEW.result) THEN json_extract(NEW.result,'$.outcome') END)='interrupted' THEN 'interrupted'
      WHEN NEW.status='done' AND (CASE WHEN json_valid(NEW.result) THEN json_extract(NEW.result,'$.outcome') END)='needs_attention'
      THEN 'needs_attention' ELSE NEW.status END`);

  }
  if (agent) watch("agent_runs","owner_id","agent","status","NEW.status!='running'","NEW.status");
  watch("dot_work_requests","user_id","queue","status","NEW.status IN ('blocked','started')","NEW.status");
  watch("dot_reminders","user_id","reminder","state","NEW.state='due'","NEW.state");
  const settings = uid => q("SELECT * FROM oti_preferences WHERE uid=?").get(uid);
  const enabled = uid => settings(uid)?.enabled !== 0;
  const memory = uid => {
    const data = settings(uid)?.memo;
    return data ? decKey(data) : "";
  };
  const nextTime = (now, minute) => {
    const target = Math.floor(now/day)*day + minute*60000;
    return target > now ? target : target + day;
  };
  const cleanError = raw => {
    if (!raw || typeof raw !== "string") return "";
    const first = raw.split(/\r?\n/)[0].replace(/\s+/g, " ").trim();
    const redacted = first
      .replace(/(?:sk-[\w-]{8,}|gfa_[\w-]{8,}|bearer\s+\S+)/gi, "[gizli]")
      .replace(/((?:password|api[_ -]?key|şifre|parola|token)\s*[:=]\s*)\S+/gi, "$1[gizli]");
    return redacted.slice(0, 160);
  };
  const studioCols = ["label", ...(studioResult ? ["result"] : []), ...(studioError ? ["error"] : []), ...(studioKind ? ["kind"] : [])].join(",");
  function recent(user, limit=40) {
    const rows = q(`SELECT id,source,ref,state,at,summary,seen FROM oti_events WHERE uid=?
      AND (? OR source NOT IN ('agent','queue')) ORDER BY at DESC,rowid DESC LIMIT ?`)
      .all(user.id, Number(!!isAdmin(user)), limit);
    for (const row of rows) {
      row.status = states[row.state] || "Durum değişti";
      if (row.source==="studio" && studio) {
        const job = q(`SELECT ${studioCols} FROM ai_jobs WHERE id=? AND user_id=?`).get(row.ref,user.id);
        row.title = job?.label || "Stüdyo";
        if (job?.kind) row.kind = job.kind;
        if (job?.result && typeof job.result === "string") {
          try {
            const parsed = JSON.parse(job.result);
            const appId = parsed?.commit?.appId || parsed?.appId || null;
            if (typeof appId === "string" && appId.trim()) row.appId = appId.trim();
          } catch {}
        }
        const errText = cleanError(job?.error);
        if (errText) row.error = errText;
      }
      if (row.source==="agent" && agent) row.title = q("SELECT task FROM agent_runs WHERE id=? AND owner_id=?").get(row.ref,user.id)?.task || "Kod Ajanı";
      if (row.source==="queue") row.title = "Sıradaki kod isteği";
      if (row.source==="reminder") row.title = "Hatırlatma";
      if (row.title) row.title = row.title.slice(0,120);
    }
    return rows;
  }
  const running = user => studio ? q(`SELECT id,label AS title,created AS at FROM ai_jobs
    WHERE user_id=? AND status='running' AND created>=? ORDER BY created DESC LIMIT 20`).all(user.id,clock()-day) : [];
  const auth = user => need(user,401,"Giriş yapın");
  route("GET","/api/oti/follow",({ user }) => {
    auth(user);
    const prefs = settings(user.id);
    return { items:recent(user,100), running:running(user), memo:memory(user.id), enabled:enabled(user.id),
      daily:prefs?.daily ?? null, due:prefs?.due ?? null };
  });
  route("PUT","/api/oti/follow",({ user,body }) => {
    auth(user);
    const uid=user.id;
    q("INSERT OR IGNORE INTO oti_preferences(uid) VALUES(?)").run(uid);
    if (Object.hasOwn(body,"enabled")) {
      need(typeof body.enabled === "boolean",400,"Takip ayarı geçersiz");
      q("UPDATE oti_preferences SET enabled=? WHERE uid=?").run(+body.enabled,uid);
      if (!body.enabled) q("DELETE FROM oti_delivery WHERE event IN (SELECT id FROM oti_events WHERE uid=?)").run(uid);
    } else if (Object.hasOwn(body,"daily")) {
      const minute=body.daily;
      need(minute===null || Number.isInteger(minute) && minute>=0 && minute<1440,400,"Saat geçersiz");
      q("UPDATE oti_preferences SET daily=?,due=? WHERE uid=?").run(minute,minute===null?null:nextTime(clock(),minute),uid);
    } else {
      need(typeof body.memo==="string" && body.memo.length<=400 && !/(?:sk-[\w-]{10,}|bearer\s+\S+|(?:password|api[_ -]?key|şifre|parola)\s*[:=])/iu.test(body.memo),400,"Özel anahtar veya parola içermeyen kısa bir tercih yaz.");
      q("UPDATE oti_preferences SET memo=? WHERE uid=?").run(body.memo.trim()?encKey(body.memo.trim()):null,uid);
    }
    return {ok:true};
  });
  route("POST","/api/oti/follow/seen-all",({ user }) => {
    auth(user);
    const info=q("UPDATE oti_events SET seen=1 WHERE uid=? AND seen=0").run(user.id);
    q("DELETE FROM oti_delivery WHERE event IN (SELECT id FROM oti_events WHERE uid=?)").run(user.id);
    return {ok:true,updated:Number(info.changes||0)};
  });
  route("POST","/api/oti/follow/:id/seen",({ user,params }) => {
    auth(user);
    need(q("UPDATE oti_events SET seen=1 WHERE uid=? AND id=?").run(user.id,params.id).changes,404,"Bildirim bulunamadı");
    q("DELETE FROM oti_delivery WHERE event=?").run(params.id);
    return {ok:true};
  });
  route("POST","/api/oti/follow/clear-seen",({ user }) => {
    auth(user);
    const info=q("DELETE FROM oti_events WHERE uid=? AND seen=1").run(user.id);
    q("DELETE FROM oti_delivery WHERE event NOT IN (SELECT id FROM oti_events)").run();
    return {ok:true,deleted:Number(info.changes||0)};
  });
  route("DELETE","/api/oti/follow/:id",({ user,params }) => {
    auth(user);
    need(q("DELETE FROM oti_events WHERE uid=? AND id=?").run(user.id,params.id).changes,404,"Bildirim bulunamadı");
    q("DELETE FROM oti_delivery WHERE event=?").run(params.id);
    return {ok:true};
  });
  const boot=clock();
  let reconciled=false;
  async function tick(now) {
    // Reuse the normal recovery path, only inside the server worker, never in CLI commands.
    if (!reconciled && studio && reconcileJob) {
      const stale=q("SELECT id,user_id FROM ai_jobs WHERE status='running' AND created>=? AND created<? LIMIT 50").all(boot-day,boot);
      for (const job of stale) reconcileJob(job.user_id,job.id);
      reconciled=stale.length<50;
    }
    for (const row of q("SELECT * FROM oti_preferences WHERE due<=? AND enabled=1 ORDER BY due LIMIT 50").all(now)) {
      db.exec("BEGIN IMMEDIATE");
      try {
        if (q("UPDATE oti_preferences SET due=? WHERE uid=? AND due=?").run(nextTime(now,row.daily),row.uid,row.due).changes) {
          const n=q(`SELECT count(*) AS total,count(*) FILTER(WHERE state IN ('needs_attention','waiting','blocked','failed','error','interrupted','deploy_failed','gave_up')) AS attention
            FROM oti_events WHERE uid=? AND at>? AND source!='digest'`).get(row.uid,now-day);
          const summary=`Son 24 saatte ${n.total} güncelleme var. ${n.attention} adım ilgini bekliyor.`;
          q("INSERT INTO oti_events(id,uid,source,ref,state,at,summary) VALUES(?,?,'digest','','digest',?,?)").run(randomUUID(),row.uid,now,summary);
        }
        db.exec("COMMIT");
      } catch(e) {db.exec("ROLLBACK");throw e}
    }
    const batch=q(`SELECT d.*,e.at,e.uid,e.state,e.source,p.keys,u.email,u.email_verified
      FROM oti_delivery d JOIN oti_events e ON e.id=d.event JOIN users u ON u.id=e.uid
      JOIN dot_push_devices p ON p.endpoint=d.device AND p.user_id=e.uid
      WHERE d.next<=? ORDER BY d.next LIMIT 30`).all(now);
    await Promise.all(batch.map(async item=>{
      const args=[item.event,item.device];
      if (!q("UPDATE oti_delivery SET next=?,attempts=attempts+1 WHERE event=? AND device=? AND next<=?").run(now+60000,...args,now).changes) return;
      const clear=()=>q("DELETE FROM oti_delivery WHERE event=? AND device=?").run(...args);
      if (item.at<=now-day || (["agent","queue"].includes(item.source) && !isAdmin(item))) return clear();
      let status=0;
      try {
        status=await sendDotPush({endpoint:item.device,keys:JSON.parse(decKey(item.keys))},
          {type:"oti-update",id:item.event,state:item.state},"mailto:bildirim@gitmapp.com",pushKey(),fetchImpl);
      } catch {}
      if(status===404 || status===410) q("DELETE FROM dot_push_devices WHERE endpoint=? AND user_id=?").run(item.device,item.uid);
      else if(status>=200 && status<300 || item.attempts>=5) clear();
      else q("UPDATE oti_delivery SET next=? WHERE event=? AND device=?").run(now+60000*2**item.attempts,...args);
    }));
  }
  return {tick,context:user=>({ preference:memory(user.id), active:running(user).length,
    updates:enabled(user.id)?recent(user,5).map(({source,status,at,summary})=>({source,status,at,summary})):[] })};
}
