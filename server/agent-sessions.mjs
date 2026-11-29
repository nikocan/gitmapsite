// Persistent job state for isolated agent workers. All owner/project IDs must
// come from authenticated server context. No worker is started by this module.
import { randomUUID } from "node:crypto";
const terminal = new Set(["verified","failed","cancelled","timed_out","step_limit","interrupted"]);
const valid = (s,n=128) => typeof s==="string" && s.trim().length>0 && s.length<=n;
export function createAgentSessions(db, now=Date.now) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS agent_sessions (
      id TEXT PRIMARY KEY, owner_id TEXT NOT NULL, project_id TEXT NOT NULL,
      goal TEXT NOT NULL, status TEXT NOT NULL, request_id TEXT NOT NULL,
      attempt INTEGER NOT NULL DEFAULT 0, worker_token TEXT, lease_until INTEGER,
      cleanup_required INTEGER NOT NULL DEFAULT 0, result TEXT,
      created INTEGER NOT NULL, updated INTEGER NOT NULL,
      UNIQUE(owner_id,project_id,request_id)
    );
    CREATE UNIQUE INDEX IF NOT EXISTS agent_session_active ON agent_sessions(owner_id,project_id)
      WHERE status IN ('queued','running','cancelling') OR cleanup_required=1;
    CREATE TABLE IF NOT EXISTS agent_events (
      session_id TEXT NOT NULL REFERENCES agent_sessions(id) ON DELETE CASCADE,
      seq INTEGER NOT NULL, type TEXT NOT NULL, payload TEXT NOT NULL,
      created INTEGER NOT NULL, PRIMARY KEY(session_id,seq)
    );
  `);
  const q = s=>db.prepare(s);
  const row = (owner,id)=>q("SELECT * FROM agent_sessions WHERE owner_id=? AND id=?").get(owner,id);
  const expose = r => r ? {id:r.id,projectId:r.project_id,goal:r.goal,status:r.status,attempt:r.attempt,
    cleanupRequired:!!r.cleanup_required,created:r.created,updated:r.updated,result:r.result?JSON.parse(r.result):null} : null;
  const tx = fn=>{ db.exec("BEGIN IMMEDIATE"); try { const v=fn(); db.exec("COMMIT"); return v; } catch(e){db.exec("ROLLBACK");throw e;} };
  const event=(id,type,payload={})=>{
    const json=JSON.stringify(payload);
    if(!valid(type,64)||json===undefined||json.length>16000) throw new Error("invalid_event");
    q("INSERT INTO agent_events VALUES(?,(SELECT COALESCE(MAX(seq),0)+1 FROM agent_events WHERE session_id=?),?,?,?)").run(id,id,type,json,now());
  };
  function create({owner,project,goal,requestId}, bind = null) {
    if(!valid(owner)||!valid(project)||!valid(goal,16000)||!valid(requestId)) throw new Error("invalid_session");
    return tx(()=>{
      const prior=q("SELECT * FROM agent_sessions WHERE owner_id=? AND project_id=? AND request_id=?").get(owner,project,requestId);
      if(prior) { if(prior.goal!==goal) throw new Error("request_conflict"); if(bind)bind(expose(prior)); return expose(prior); }
      if(q("SELECT id FROM agent_sessions WHERE owner_id=? AND project_id=? AND (status IN ('queued','running','cancelling') OR cleanup_required=1)").get(owner,project)) throw new Error("project_busy");
      const id=randomUUID(), t=now();
      q("INSERT INTO agent_sessions(id,owner_id,project_id,goal,status,request_id,created,updated) VALUES(?,?,?,?,'queued',?,?,?)").run(id,owner,project,goal,requestId,t,t);
      event(id,"queued"); const created=expose(row(owner,id)); if(bind)bind(created); return created;
    });
  }
  const lease = n=> Number.isSafeInteger(n)&&n>=1000&&n<=600000?n:30000;
  function claim(owner,id,leaseMs=30000) {
    return tx(()=>{
      const token=randomUUID(), t=now();
      if(!q("UPDATE agent_sessions SET status='running',attempt=attempt+1,worker_token=?,lease_until=?,updated=? WHERE owner_id=? AND id=? AND status='queued' AND cleanup_required=0").run(token,t+lease(leaseMs),t,owner,id).changes) return null;
      event(id,"running"); return {session:expose(row(owner,id)),token};
    });
  }
  function heartbeat(owner,id,token,leaseMs=30000) {
    const t=now();
    return !!q("UPDATE agent_sessions SET lease_until=?,updated=? WHERE owner_id=? AND id=? AND worker_token=? AND status IN ('running','cancelling') AND lease_until>?").run(t+lease(leaseMs),t,owner,id,token,t).changes;
  }
  function append(owner,id,token,type,payload) {
    return tx(()=>{
      const r=row(owner,id);
      if(!r||r.worker_token!==token||r.lease_until<=now()||r.status!=="running") return false;
      event(id,type,payload);return true;
    });
  }
  function cancel(owner,id) {
    return tx(()=>{
      const r=row(owner,id); if(!r)return null;
      if(r.status==="queued"||r.status==="running"){
        const status=r.status==="queued"?"cancelled":"cancelling";
        q("UPDATE agent_sessions SET status=?,updated=? WHERE id=?").run(status,now(),id);event(id,status);
      }
      return expose(row(owner,id));
    });
  }
  function finish(owner,id,token,result,onVerified = null) {
    if(!terminal.has(result?.status)||result.status==="interrupted")throw new Error("invalid_result");
    return tx(()=>{
      const r=row(owner,id);if(!r||r.worker_token!==token||r.lease_until<=now()||!["running","cancelling"].includes(r.status))return false;
      const status=r.status==="cancelling"?"cancelled":result.status;
      const evidence=Array.isArray(result.evidence)?result.evidence.filter(x=>valid(x,2000)).slice(0,20):[];
      if(status==="verified"&&!evidence.length)throw new Error("verification_required");
      const cleanup=status==="cancelled"||status==="timed_out"||result.requiresWorkerCleanup===true;
      const summary=JSON.stringify({status,evidence:status==="verified"?evidence:[],summary:typeof result.summary==="string"?result.summary.slice(0,4000):""});
      q("UPDATE agent_sessions SET status=?,cleanup_required=?,result=?,lease_until=NULL,updated=? WHERE id=?").run(status,+cleanup,summary,now(),id);
      if(status==="verified"&&onVerified)onVerified(expose(row(owner,id)));
      event(id,status);return true;
    });
  }
  function recoverExpired() {
    return tx(()=>{
      const expired=q("SELECT id FROM agent_sessions WHERE status IN ('running','cancelling') AND lease_until<=?").all(now());
      for(const {id} of expired){q("UPDATE agent_sessions SET status='interrupted',cleanup_required=1,lease_until=NULL,updated=? WHERE id=?").run(now(),id);event(id,"interrupted");}
      return expired.map(x=>x.id);
    });
  }
  // Called only by the worker supervisor after confirmed termination/isolation.
  function acknowledgeCleanup(owner,id,token) {
    return tx(()=>{
      const r=row(owner,id);if(!r||r.worker_token!==token||!r.cleanup_required||!terminal.has(r.status))return false;
      q("UPDATE agent_sessions SET cleanup_required=0,worker_token=NULL,updated=? WHERE id=?").run(now(),id);event(id,"worker_cleaned");return true;
    });
  }
  function events(owner,id,after=0) {
    if(!row(owner,id))return null;
    return q("SELECT seq,type,payload,created FROM agent_events WHERE session_id=? AND seq>? ORDER BY seq LIMIT 200").all(id,Number.isSafeInteger(after)&&after>=0?after:0).map(x=>({...x,payload:JSON.parse(x.payload)}));
  }
  return {create,claim,heartbeat,append,cancel,finish,recoverExpired,acknowledgeCleanup,events,get:(owner,id)=>expose(row(owner,id))};
}
