import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
import {createAgentWorkflow} from './agent-workflow.mjs';
import {createSkillLab} from './agent-skill-lab.mjs';
const hash=s=>createHash('sha256').update(s).digest('hex');
const baseline=[{path:'app.js',content:'export const count=1;'},{path:'README.md',content:'Keep me'}];
const binding={owner:'u',project:'p',repo:'owner/repo',branch:'main',head:'a'.repeat(40)};
const checks=[{id:'functional',version:'sha256:'+'b'.repeat(64),run:({snapshot,revision})=>({status:snapshot.find(f=>f.path==='app.js').content==='export const count=2;'?'passed':'failed',revision,cleanupRequired:false,evidence:'Count must equal two'})}];
function fixture(t){const db=new DatabaseSync(':memory:');t.after(()=>db.close());db.exec("PRAGMA foreign_keys=ON; CREATE TABLE apps(id TEXT PRIMARY KEY); INSERT INTO apps VALUES('p'); CREATE TABLE skills(id TEXT PRIMARY KEY,kind TEXT,cat TEXT,name TEXT,who TEXT,body TEXT,version INTEGER,status TEXT); CREATE TABLE skill_versions(id INTEGER PRIMARY KEY,skill_id TEXT,body TEXT,version INTEGER,status TEXT,origin TEXT,source_url TEXT,license TEXT);");const w=createAgentWorkflow(db);w.chat.append({owner:'u',project:'p',requestId:'r1',text:'Change count to 2'});return {db,w};}
const args={binding,requestId:'r1',baseline,allowedPaths:['app.js'],checks,authorized:true,budgetReserved:true,approved:true};
function decide(){let step=0;return ({goal,history})=>{assert.equal(goal,'Change count to 2');if(++step===1)return {type:'tool',name:'read_file',args:{path:'app.js',offset:0}};if(step===2){const r=JSON.parse(history.at(-1).output);return {type:'tool',name:'replace_text',args:{path:'app.js',expectedSha:r.sha256,before:'1',after:'2'}};}return {type:'finish',summary:'Updated'};};}
const cfg={checks,authorize:()=>true,cleanup:()=>true};
test('recorded chat is bound to approved immutable job; retry is idempotent',t=>{const {w}=fixture(t);for(const patch of [{authorized:false},{approved:false},{budgetReserved:false},{requestId:'missing'}])assert.throws(()=>w.enqueue({...args,...patch}));const s=w.enqueue(args);assert.equal(s.goal,'Change count to 2');assert.equal(w.enqueue(args).id,s.id);assert.throws(()=>w.enqueue({...args,allowedPaths:['README.md']}),/workflow_conflict/);});
test('chat to verified durable candidate and actual review-branch adapter',async t=>{const {w,db}=fixture(t),s=w.enqueue(args);const r=await w.run({owner:'u',id:s.id,...cfg,decide:decide()});assert.equal(r.session.status,'verified');assert.equal(r.cleaned,true);const reopened=createAgentWorkflow(db),a=reopened.artifact('u',s.id);assert.equal(a.candidate[0].content,'Keep me');assert.equal(a.candidate[1].content,'export const count=2;');assert.equal(reopened.artifact('v',s.id),null);
 const refs=new Map([['main',binding.head]]),commit='d'.repeat(40),tree='e'.repeat(40);const blob=s=>createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex');
 const remote={readRef:async(_,b)=>refs.get(b)??null,readCommit:async()=>({tree}),readTree:async()=>({truncated:false,entries:baseline.map(f=>({path:f.path,mode:'100644',type:'blob',sha:blob(f.content)}))}),createTree:async(_,p,changes)=>{assert.equal(changes.length,1);assert.equal(changes[0].path,'app.js');return 'f'.repeat(40);},createCommit:async()=>commit,createRef:async(_,b,c)=>refs.set(b,c)};
 assert.equal((await reopened.save({owner:'u',id:s.id,binding,remote,authorized:false})).status,'permission_required');
 const saved=await reopened.save({owner:'u',id:s.id,binding,remote,authorized:true});assert.equal(saved.status,'saved_for_review');assert.equal(refs.get('main'),binding.head);assert.equal(refs.get(saved.branch),commit);});
test('failed or unclean execution cannot expose or save an artifact',async t=>{const {w}=fixture(t),s=w.enqueue(args);const r=await w.run({owner:'u',id:s.id,...cfg,decide:decide(),cleanup:()=>false});assert.equal(r.session.status,'verified');assert.equal(r.session.cleanupRequired,true);assert.equal(w.artifact('u',s.id),null);assert.equal((await w.save({owner:'u',id:s.id,binding,authorized:true})).status,'verified_artifact_required');});
test('changed check suite rejected before claim or model call',async t=>{const {w}=fixture(t),s=w.enqueue(args);await assert.rejects(w.run({owner:'u',id:s.id,...cfg,checks:[{...checks[0],version:'sha256:'+'c'.repeat(64)}],decide:decide()}),/suite_changed/);assert.equal(w.sessions.get('u',s.id).status,'queued');});
test('scope prevents writes even when worker authorizer permits them',async t=>{const {w}=fixture(t),s=w.enqueue(args);const r=await w.run({owner:'u',id:s.id,...cfg,maxSteps:2,decide:()=>({type:'tool',name:'create_file',args:{path:'extra.js',content:'export {};'}})});assert.equal(r.session.status,'step_limit');assert.equal(w.artifact('u',s.id),null);assert.ok(w.sessions.events('u',s.id).some(e=>e.type==='tool_denied'));});
test('cancellation during verification cannot create a verified artifact',async t=>{const {w}=fixture(t),s=w.enqueue(args);const r=await w.run({owner:'u',id:s.id,...cfg,decide:decide(),checks:[{...checks[0],run:({revision})=>{w.sessions.cancel('u',s.id);return {status:'passed',revision,cleanupRequired:false,evidence:'pass'};}}]});assert.equal(r.session.status,'cancelled');assert.equal(w.artifact('u',s.id),null);});
test('a conflicting job specification rolls back the enclosing session creation',t=>{const {w,db}=fixture(t);db.exec("CREATE TRIGGER reject_workflow BEFORE INSERT ON agent_workflow_jobs BEGIN SELECT RAISE(ABORT,'test rejection'); END;");assert.throws(()=>w.enqueue(args));assert.equal(w.chat.status('u','p'),null);});

function reviewedSkill(db) {
  const id='count-skill', body='Validate the requested counter change with the approved functional checks.';
  db.prepare("INSERT INTO skills(id,kind,cat,name,who,body,version,status) VALUES(?,'plan','count','Counter','Count changes',?,1,'yayinda')").run(id,body);
  const version=Number(db.prepare("INSERT INTO skill_versions(skill_id,body,version,status,origin) VALUES(?,?,1,'yayinda','yonetici')").run(id,body).lastInsertRowid);
  const lab=createSkillLab(db), suite=hash('workflow held-out skill suite');
  function certify() {
    const subject=lab.subject(version);
    const review={origin:'internal',candidateHash:hash(body),manifestHash:subject.manifestHash,security:true,licenseVerified:true,scopePreserved:true};
    const cases=[1,2,3].map(i=>({id:'count'+i,suite,baselineHash:hash(subject.baseline),candidateHash:review.candidateHash,
      heldOut:true,baseline:70,candidate:80,withoutSkill:70,baselineCost:1,candidateCost:1,securityPassed:true,requiredPassed:true}));
    assert.equal(lab.record({versionId:version,suite,review,cases}).ok,true);
  }
  certify();return {id,version,lab,certify,revoke:()=>lab.revoke(version)};
}
function skillDecide(onFinish=()=>{}) {
  const edit=decide();let step=0;
  return state=>{
    if(++step===1)return {type:'tool',name:'search_skills',args:{query:'count'}};
    if(step===2)return {type:'tool',name:'load_skill',args:{id:'count-skill'}};
    const action=edit(state);if(action.type==='finish')onFinish();return action;
  };
}
function versionRemote(onCall=()=>{}) {
  const refs=new Map([['main',binding.head]]), calls=[], commit='d'.repeat(40), tree='e'.repeat(40);
  const blob=s=>createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex');
  const methods={
    readRef:(_,branch)=>refs.get(branch)??null,
    readCommit:()=>({tree}),
    readTree:()=>({truncated:false,entries:baseline.map(f=>({path:f.path,mode:'100644',type:'blob',sha:blob(f.content)}))}),
    createTree:()=>'f'.repeat(40),createCommit:()=>commit,
    createRef:(_,branch,sha)=>refs.set(branch,sha)
  };
  const remote=Object.fromEntries(Object.entries(methods).map(([name,run])=>[name,async(...params)=>{
    calls.push(name);const value=run(...params);await onCall(name,params);return value;
  }]));
  return {remote,calls,refs};
}

test('revocation while tool authorization is pending prevents the authorized write',async t=>{
  const {w,db}=fixture(t), skill=reviewedSkill(db), s=w.enqueue(args);
  const result=await w.run({owner:'u',id:s.id,...cfg,decide:skillDecide(),maxSteps:6,
    authorize:async request=>{if(request.name==='replace_text'){await Promise.resolve();skill.revoke();}return true;}});
  const events=w.sessions.events('u',s.id);
  assert.equal(events.some(e=>e.type==='tool_started'&&e.payload?.name==='replace_text'),false);
  assert.ok(events.some(e=>e.type==='tool_denied'&&e.payload?.name==='replace_text'));
  assert.notEqual(result.session.status,'verified');assert.equal(w.artifact('u',s.id),null);
});

test('revocation of searched metadata fences the job even without loading the skill body',async t=>{
  const {w,db}=fixture(t), skill=reviewedSkill(db), s=w.enqueue(args);let decisions=0;
  const result=await w.run({owner:'u',id:s.id,...cfg,decide:()=>{
    if(++decisions===1)return {type:'tool',name:'search_skills',args:{query:'count'}};
    skill.revoke();return {type:'tool',name:'read_file',args:{path:'app.js',offset:0}};
  }});
  const events=w.sessions.events('u',s.id);
  assert.ok(events.some(e=>e.type==='tool_succeeded'&&e.payload?.name==='search_skills'));
  assert.equal(events.some(e=>e.type==='tool_started'&&['load_skill','read_file'].includes(e.payload?.name)),false);
  assert.equal(decisions,2);assert.notEqual(result.session.status,'verified');assert.equal(w.artifact('u',s.id),null);
});

test('revocation before or during verification cannot attest a candidate',async t=>{
  for(const timing of ['before','during'])await t.test(timing,async t=>{
    const {w,db}=fixture(t), skill=reviewedSkill(db);let checked=0;
    const guardedChecks=[{...checks[0],run:async input=>{checked++;if(timing==='during'){await Promise.resolve();skill.revoke();}return checks[0].run(input);}}];
    const s=w.enqueue({...args,checks:guardedChecks});
    const result=await w.run({owner:'u',id:s.id,...cfg,checks:guardedChecks,
      decide:skillDecide(()=>{if(timing==='before')skill.revoke();}),maxSteps:6});
    assert.equal(checked,timing==='before'?0:1);
    assert.equal(w.sessions.events('u',s.id).some(e=>e.type==='verification_passed'),false);
    assert.notEqual(result.session.status,'verified');assert.equal(w.artifact('u',s.id),null);
  });
});

test('revocation during cleanup or after reopening prevents artifact retrieval and saving',async t=>{
  for(const timing of ['cleanup','reopen'])await t.test(timing,async t=>{
    const {w,db}=fixture(t), skill=reviewedSkill(db), s=w.enqueue(args);
    await w.run({owner:'u',id:s.id,...cfg,decide:skillDecide(),cleanup:async()=>{
      await Promise.resolve();if(timing==='cleanup')skill.revoke();return true;
    }});
    if(timing==='reopen')skill.revoke();
    const reopened=createAgentWorkflow(db), {remote,calls}=versionRemote();
    assert.equal(reopened.artifact('u',s.id),null);
    assert.equal((await reopened.save({owner:'u',id:s.id,binding,authorized:true,remote})).status,'verified_artifact_required');
    assert.deepEqual(calls,[]);
  });
});

test('saving rechecks skill approval after remote waits and stops later writes',async t=>{
  for(const boundary of ['readRef','readCommit','readTree','createTree','createCommit','createRef'])await t.test(boundary,async t=>{
    const {w,db}=fixture(t), skill=reviewedSkill(db), s=w.enqueue(args);
    await w.run({owner:'u',id:s.id,...cfg,decide:skillDecide()});
    const {remote,calls,refs}=versionRemote(async name=>{if(name===boundary){await Promise.resolve();skill.revoke();}});
    const saved=await w.save({owner:'u',id:s.id,binding,authorized:true,remote});
    assert.equal(saved.status,'skill_approval_changed');
    assert.equal(calls.at(-1),boundary);
    assert.equal(refs.size,boundary==='createRef'?2:1);
    assert.equal(refs.get('main'),binding.head);
    assert.equal(w.artifact('u',s.id),null);
  });
});

test('persisted artifacts without skill evidence fail closed after reopening',async t=>{
  const {w,db}=fixture(t), s=w.enqueue(args);
  await w.run({owner:'u',id:s.id,...cfg,decide:decide()});
  const stored=JSON.parse(db.prepare('SELECT artifact FROM agent_workflow_jobs WHERE session_id=?').get(s.id).artifact);
  delete stored.skills;
  db.prepare('UPDATE agent_workflow_jobs SET artifact=? WHERE session_id=?').run(JSON.stringify(stored),s.id);
  const reopened=createAgentWorkflow(db);
  assert.equal(reopened.artifact('u',s.id),null);
});

test('a new metadata review cannot authorize artifacts produced under the old manifest',async t=>{
  const {w,db}=fixture(t), skill=reviewedSkill(db), s=w.enqueue(args);
  await w.run({owner:'u',id:s.id,...cfg,decide:skillDecide()});
  assert.ok(w.artifact('u',s.id));
  db.prepare('UPDATE skills SET who=? WHERE id=?').run('A different approved audience',skill.id);
  skill.certify();assert.equal(skill.lab.trustedVersions().length,1);
  const reopened=createAgentWorkflow(db), {remote,calls}=versionRemote();
  assert.equal(reopened.artifact('u',s.id),null);
  assert.equal((await reopened.save({owner:'u',id:s.id,binding,authorized:true,remote})).status,'verified_artifact_required');
  assert.deepEqual(calls,[]);
});

test('revoking guidance after verification fences the persisted artifact and subsequent save',async t=>{
  const {db,w}=fixture(t);
  const {createSkillLab,skillDigest}=await import('./agent-skill-lab.mjs');
  const lab=createSkillLab(db),body='Use the approved count field only.',suite=hash('cases');
  db.prepare('INSERT INTO skills VALUES(?,?,?,?,?,?,?,?)').run('count','quality','quality','Count','Count',body,1,'yayinda');
  db.prepare("INSERT INTO skill_versions(id,skill_id,body,version,status,origin) VALUES(1,'count',?,1,'yayinda','katalog')").run(body);
  const review={origin:'internal',candidateHash:skillDigest(body),manifestHash:lab.subject(1).manifestHash,
    scopePreserved:true,security:true,licenseVerified:true};
  const cases=[1,2,3].map(i=>({id:'count'+i,suite,baselineHash:skillDigest(''),candidateHash:review.candidateHash,
    baseline:70,candidate:80,withoutSkill:70,heldOut:true,baselineCost:1,candidateCost:1,requiredPassed:true,securityPassed:true}));
  assert.equal(lab.record({versionId:1,suite,review,cases}).ok,true);
  const steps=[{type:'tool',name:'search_skills',args:{query:'count'}},{type:'tool',name:'load_skill',args:{id:'count'}}];
  const edit=decide(),session=w.enqueue(args);
  await w.run({owner:'u',id:session.id,...cfg,decide:state=>steps.shift() || edit(state)});
  assert.equal(w.artifact('u',session.id).skills[0].sha256,skillDigest(body));
  lab.revoke(1);
  assert.equal(createAgentWorkflow(db).artifact('u',session.id),null);
  assert.equal((await w.save({owner:'u',id:session.id,binding,authorized:true})).status,'verified_artifact_required');
});
