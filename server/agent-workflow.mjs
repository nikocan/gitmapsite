import {createAgentSessions} from './agent-sessions.mjs';
import {createAgentChat} from './agent-chat.mjs';
import {createAgentWorkspace} from './agent-workspace.mjs';
import {createAgentSkillTools} from './agent-skill-tools.mjs';
import {createSkillLab} from './agent-skill-lab.mjs';
import {createQualityGate,snapshotDigest} from './agent-quality.mjs';
import {createAgentVersions} from './agent-version.mjs';
import {runAgent} from './agent-core.mjs';
import {createHash} from 'node:crypto';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sha=x=>typeof x==='string'&&/^[a-f0-9]{40}$/.test(x);
const active=new Set(['queued','running','cancelling']);
const ordered=s=>createAgentWorkspace(s).exportSnapshot().sort((a,b)=>a.path<b.path?-1:a.path>b.path?1:0);

// Internal integration pilot, not a public endpoint. All bindings, budgets,
// snapshots, check suites and approval decisions are trusted server inputs.
export function createAgentWorkflow(db,{now=Date.now}={}){
  const sessions=createAgentSessions(db,now),chat=createAgentChat(db,now),lab=createSkillLab(db),versions=createAgentVersions(db);
  db.exec(`CREATE TABLE IF NOT EXISTS agent_workflow_jobs(
    session_id TEXT PRIMARY KEY REFERENCES agent_sessions(id) ON DELETE CASCADE,
    spec_hash TEXT NOT NULL, spec TEXT NOT NULL, artifact TEXT
  )`);
  const q=s=>db.prepare(s);
  const row=id=>q('SELECT * FROM agent_workflow_jobs WHERE session_id=?').get(id);
  function enqueue({binding,requestId,baseline,allowedPaths,checks,authorized,budgetReserved,approved}){
    if(authorized!==true||budgetReserved!==true||approved!==true)throw Error('approval_or_budget_required');
    const {owner,project,repo,branch,head}=binding??{};
    if(!sha(head)||typeof repo!=='string'||typeof branch!=='string')throw Error('invalid_binding');
    const message=q('SELECT text FROM agent_chat_messages WHERE owner_id=? AND project_id=? AND request_id=?').get(owner,project,requestId);
    if(!message)throw Error('message_required');
    const source=ordered(baseline),paths=[...new Set(allowedPaths??[])].sort();
    const gate=createQualityGate({baseline:source,allowedPaths:paths,checks});
    const spec={binding:{owner,project,repo,branch,head},requestId,baseline:source,allowedPaths:paths,suiteHash:gate.suiteHash};
    const specHash=hash(spec);
    return sessions.create({owner,project,goal:message.text,requestId},session=>{
      q('INSERT OR IGNORE INTO agent_workflow_jobs(session_id,spec_hash,spec) VALUES(?,?,?)').run(session.id,specHash,JSON.stringify(spec));
      if(row(session.id)?.spec_hash!==specHash)throw Error('workflow_conflict');
    });
  }
  const stillTrusted = used => lab.acceptsEvidence(used);
  async function run({owner,id,checks,decide,authorize,cleanup,signal,leaseMs=30000,pollMs=1000,maxSteps=20,timeoutMs=120000}){
    if(typeof decide!=='function'||typeof authorize!=='function'||typeof cleanup!=='function'||!Number.isSafeInteger(leaseMs)||leaseMs<1000||leaseMs>600000||!Number.isSafeInteger(pollMs)||pollMs<10||pollMs>leaseMs/2)throw Error('invalid_worker');
    const session=sessions.get(owner,id),stored=row(id);
    if(!session||!stored||session.status!=='queued')return null;
    const spec=JSON.parse(stored.spec);
    if(spec.binding.owner!==owner||spec.binding.project!==session.projectId||hash(spec)!==stored.spec_hash)throw Error('workflow_conflict');
    const workspace=createAgentWorkspace(spec.baseline,{writable:true});
    const gate=createQualityGate({baseline:spec.baseline,allowedPaths:spec.allowedPaths,checks});
    if(gate.suiteHash!==spec.suiteHash)throw Error('suite_changed');
    const skills=createAgentSkillTools(db,{trustedVersions:lab.trustedEvidence});
    const tools={...workspace.tools,...skills.tools},allowed=new Set(spec.allowedPaths);
    const claim=sessions.claim(owner,id,leaseMs);if(!claim)return null;
    const token=claim.token,ctl=new AbortController(),stop=signal?AbortSignal.any([signal,ctl.signal]):ctl.signal;
    let report=null,blocked=false,recorded=false,cleaned=false;
    const guard=()=>{
      if(stop.aborted)return false;
      try{if(sessions.get(owner,id)?.status==='running'&&sessions.heartbeat(owner,id,token,leaseMs))return true;}catch{}
      ctl.abort();return false;
    };
    // Authorization can await a policy service. Recheck at execution as well,
    // so a review revoked while waiting cannot authorize even a local write.
    const canContinue=()=>guard()&&!blocked&&stillTrusted(skills.evidence());
    for(const [name,tool] of Object.entries(tools))tools[name]={...tool,run:(...args)=>{
      if(!canContinue())return {ok:false,error:'skill_approval_changed'};
      return tool.run(...args);
    }};
    const timer=setInterval(guard,pollMs);
    let result;
    try{
      result=await runAgent({goal:session.goal,tools,decide:state=>{
          if(!canContinue())throw Error('worker_blocked');
          return decide(state);
        },signal:stop,maxSteps,timeoutMs,
        authorize:async req=>canContinue()&&(!['replace_text','create_file'].includes(req.name)||allowed.has(req.args.path))&&await authorize(req)===true&&canContinue(),
        onEvent:e=>{try{if(!sessions.append(owner,id,token,e.type,{name:e.name,status:e.status}))ctl.abort();}catch{ctl.abort();}},
        verify:async({signal:checkSignal})=>{
          if(!canContinue())return {ok:false,reason:'worker_blocked'};
          report=await gate.evaluate(workspace.exportSnapshot(),{signal:checkSignal});
          if(report.requiresWorkerCleanup)blocked=true;
          if(!canContinue())return {ok:false,reason:'worker_blocked'};
          return {ok:report.ok,evidence:report.evidence,reason:report.status,checks:report.checks};
        }});
      const candidate=workspace.exportSnapshot();
      const used = skills.evidence();
      const verified=stillTrusted(used)&&!blocked&&!stop.aborted&&result.status==='verified'&&report?.ok&&snapshotDigest(candidate)===report.revision;
      if(!verified){workspace.rollback();if(result.status==='verified')result={status:'failed'};}
      // Persist evidence and candidate in the SAME transaction as the fenced
      // terminal status; a cancellation or expired lease cannot expose it.
      recorded=sessions.finish(owner,id,token,{...result,requiresWorkerCleanup:true},verified?()=>{
        q('UPDATE agent_workflow_jobs SET artifact=? WHERE session_id=?').run(JSON.stringify({candidate,report,skills:used}),id);
      }:null);
      if(!recorded)sessions.recoverExpired();
    }catch{
      workspace.rollback();
      try{recorded=sessions.finish(owner,id,token,{status:'failed',requiresWorkerCleanup:true});if(!recorded)sessions.recoverExpired();}catch{}
    }finally{
      clearInterval(timer);
      try{cleaned=await cleanup({owner,id,token})===true;}catch{}
      if(cleaned)sessions.acknowledgeCleanup(owner,id,token);
    }
    return {recorded,cleaned,session:sessions.get(owner,id)};
  }
  function artifact(owner,id){
    const s=sessions.get(owner,id),r=row(id);
    if(!s||s.status!=='verified'||s.cleanupRequired||!r?.artifact)return null;
    const spec=JSON.parse(r.spec),a=JSON.parse(r.artifact);
    if(!stillTrusted(a.skills)||hash(spec)!==r.spec_hash||spec.binding.owner!==owner||spec.binding.project!==s.projectId||snapshotDigest(a.candidate)!==a.report.revision)return null;
    return {spec,...a};
  }
  async function save({owner,id,binding,authorized,remote}){
    if(authorized!==true)return {status:'permission_required'};
    const a=artifact(owner,id);
    if(!a)return {status:'verified_artifact_required'};
    const b=a.spec.binding;
    if(!binding||['owner','project','repo','branch','head'].some(k=>b[k]!==binding[k]))return {status:'binding_changed'};
    versions.stage({binding:b,job:id,baseline:a.spec.baseline,candidate:a.candidate,report:a.report});
    let invalidated=false;
    const requireCurrent=()=>{
      if(invalidated||!artifact(owner,id)){invalidated=true;throw Error('skill_approval_changed');}
    };
    // Each remote wait is a revocation boundary. An already-issued write may
    // complete, but it cannot authorize the next write or a stale success.
    const guardedRemote=Object.fromEntries(['readRef','readCommit','readTree','createTree','createCommit','createRef'].map(name=>[
      name,async(...params)=>{requireCurrent();const result=await remote[name](...params);requireCurrent();return result;}
    ]));
    const result=await versions.save({binding:b,job:id,baseline:a.spec.baseline,candidate:a.candidate,remote:guardedRemote});
    return invalidated||!artifact(owner,id)?{status:'skill_approval_changed'}:result;
  }
  return {chat,sessions,enqueue,run,artifact,save};
}
