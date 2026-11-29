import {createAgentWorkflow} from './agent-workflow.mjs';
import {createPilotQuota} from './agent-provider-pilot.mjs';
import {jsonDecisionAdapter} from './agent-core.mjs';
import {createHash} from 'node:crypto';

const project='agent-integration-fixture';
const goal='Inspect booking.json, disable overlapping appointments, retain the 30 minute duration, then request independent verification. Edit only booking.json.';
const baseline=[{path:'booking.json',content:'{"allowOverlap":true,"slotMinutes":30}\n'}];
const checks=[{id:'booking_policy',version:'sha256:'+createHash('sha256').update('booking-policy-fixture-v1').digest('hex'),run:({snapshot,revision})=>{
  let ok=false;
  try{const p=JSON.parse(snapshot.find(f=>f.path==='booking.json').content);ok=Object.keys(p).sort().join(',')==='allowOverlap,slotMinutes'&&p.allowOverlap===false&&p.slotMinutes===30;}catch{}
  return {status:ok?'passed':'failed',revision,cleanupRequired:false,evidence:ok?'Fixture booking policy verified':'Disable overlap and preserve the 30 minute duration'};
}}];
const valid=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(x);

// Separate SQLite database, with no real projects, skills, or customer content.
// Only one trusted administrator may access the fixed synthetic workload.
// No subprocesses, filesystem tools, remote repository writes, or publishing.
export function createQueuedAgentPilot(db,{chat,authorizedOwner,now=Date.now}={}){
  if(typeof chat!=='function'||typeof authorizedOwner!=='function')throw Error('invalid_pilot_config');
  db.exec("PRAGMA foreign_keys=ON; CREATE TABLE IF NOT EXISTS apps(id TEXT PRIMARY KEY); CREATE TABLE IF NOT EXISTS skills(id TEXT PRIMARY KEY,kind TEXT,cat TEXT,name TEXT,who TEXT,body TEXT,version INTEGER,status TEXT); CREATE TABLE IF NOT EXISTS skill_versions(id INTEGER PRIMARY KEY,skill_id TEXT,body TEXT,version INTEGER,status TEXT,origin TEXT,source_url TEXT,license TEXT); INSERT OR IGNORE INTO apps VALUES('agent-integration-fixture');");
  const w=createAgentWorkflow(db,{now}),quota=createPilotQuota(db,{now});
  const q=s=>db.prepare(s);
  let busy=false,closed=false,timer=null;
  const ownerOK=owner=>valid(owner)&&authorizedOwner(owner)===true;
  function enqueue(owner,requestId){
    if(!ownerOK(owner)||!valid(requestId))throw Error('invalid_pilot_request');
    const old=q('SELECT id FROM agent_sessions WHERE owner_id=? AND project_id=? AND request_id=?').get(owner,project,requestId);
    if(old)return w.sessions.get(owner,old.id);
    if(q("SELECT 1 FROM agent_sessions WHERE status IN ('queued','running','cancelling') OR cleanup_required=1").get())throw Error('pilot_busy');
    if(!quota.reserve())throw Error('pilot_quota');
    w.chat.append({owner,project,requestId,text:goal});
    return w.enqueue({binding:{owner,project,repo:'fixture/booking',branch:'main',head:'0'.repeat(40)},requestId,baseline,allowedPaths:['booking.json'],checks,authorized:true,budgetReserved:true,approved:true});
  }
  function status(owner,id){
    if(!ownerOK(owner)||!valid(id))return null;
    const s=w.sessions.get(owner,id);
    if(!s||s.projectId!==project)return null;
    const a=w.artifact(owner,id);
    return {id:s.id,status:s.status,cleanupRequired:s.cleanupRequired,created:s.created,updated:s.updated,evidence:s.result?.evidence??[],artifact:a?{revision:a.report.revision,changedPaths:a.report.changedPaths,fixture:true}:null,fixture:true};
  }
  function cancel(owner,id){if(!status(owner,id))return null;w.sessions.cancel(owner,id);return status(owner,id);}
  async function tick(){
    if(busy||closed)return null;busy=true;
    try{
      w.sessions.recoverExpired();
      // Interrupted leases are deliberately left locked for operator recovery.
      // This prevents automatic replay of potentially charged model requests.
      if(q("SELECT 1 FROM agent_sessions WHERE status IN ('running','cancelling') OR cleanup_required=1").get())return null;
      const job=q("SELECT id,owner_id FROM agent_sessions WHERE status='queued' ORDER BY created,id LIMIT 1").get();
      if(!job)return null;
      if(!ownerOK(job.owner_id)){w.sessions.cancel(job.owner_id,job.id);return null;}
      let calls=0;
      const decide=jsonDecisionAdapter(async(messages,{signal})=>{
        if(!ownerOK(job.owner_id)||++calls>6)throw Error('pilot_limit');
        signal.throwIfAborted();
        return chat(job.owner_id,messages,{signal,maxTokens:1024});
      });
      // All tools are synchronous in-memory edits/reads; the only async action
      // is the abortable model transport. No OS worker exists to terminate here.
      return await w.run({owner:job.owner_id,id:job.id,checks,decide,authorize:()=>ownerOK(job.owner_id),cleanup:()=>true,maxSteps:6,timeoutMs:90000,leaseMs:30000,pollMs:500});
    }finally{busy=false;}
  }
  function start(){if(timer||closed)return;timer=setInterval(()=>tick().catch(()=>{}),1000);timer.unref();}
  function stop(){closed=true;if(timer)clearInterval(timer);}
  return {enqueue,status,cancel,tick,start,stop};
}
export function registerQueuedAgentPilot({route,need,isAdmin,pilot}){
  const scope=user=>{need(isAdmin(user),403,'Yetkisiz');need(pilot,503,'Ajan kuyruk pilotu kapalı');return user.id;};
  const root='/api/admin/agent/queue';
  route('POST',root,({user,body})=>{
    const owner=scope(user);need(valid(body?.requestId),400,'Geçersiz istek kimliği');
    try{const s=pilot.enqueue(owner,body.requestId);return {id:s.id,status:s.status,fixture:true};}
    catch(e){if(e.message==='pilot_busy')need(false,409,'Pilot çalışıyor veya güvenli temizlik bekliyor');if(e.message==='pilot_quota')need(false,429,'Günlük pilot sınırı doldu');throw e;}
  });
  route('GET',root+'/:id',({user,params})=>{const s=pilot.status(scope(user),params.id);need(s,404,'Pilot bulunamadı');return s;});
  route('POST',root+'/:id/cancel',({user,params})=>{const s=pilot.cancel(scope(user),params.id);need(s,404,'Pilot bulunamadı');return s;});
}
