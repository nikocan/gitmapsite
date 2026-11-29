import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {createQueuedAgentPilot,registerQueuedAgentPilot} from './agent-queue-pilot.mjs';
function setup(t,opts={}){
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());let calls=0;
 const chat=async(_,messages)=>{
   calls++;const state=JSON.parse(messages[1].content);
   if(calls%3===1)return {text:JSON.stringify({type:'tool',name:'read_file',args:{path:'booking.json',offset:0}})};
   if(calls%3===2){const r=JSON.parse(state.history.at(-1).output);return {text:JSON.stringify({type:'tool',name:'replace_text',args:{path:'booking.json',expectedSha:r.sha256,before:'true',after:'false'}})};}
   return {text:JSON.stringify({type:'finish'})};
 };
 const config={authorizedOwner:o=>o==='admin',chat,...opts};
 return {db,p:createQueuedAgentPilot(db,config),config,calls:()=>calls};
}
test('queued model task persists across reopening and completes independently of HTTP',async t=>{
 const {db,p,config,calls}=setup(t);const job=p.enqueue('admin','one');assert.equal(job.status,'queued');assert.equal(calls(),0);assert.equal(p.enqueue('admin','one').id,job.id);
 const reopened=createQueuedAgentPilot(db,config);await reopened.tick();const s=reopened.status('admin',job.id);assert.equal(s.status,'verified');assert.equal(s.cleanupRequired,false);assert.deepEqual(s.artifact.changedPaths,['booking.json']);assert.equal(calls(),3);
 assert.equal(reopened.status('other',job.id),null);assert.equal(await reopened.tick(),null);
});
test('quota, duplicate requests, and global busy state are enforced',async t=>{
 const {p}=setup(t);
 const a=p.enqueue('admin','a');assert.throws(()=>p.enqueue('admin','b'),/pilot_busy/);
 p.cancel('admin',a.id);
 for(const r of ['b','c']){const s=p.enqueue('admin',r);p.cancel('admin',s.id);}
 assert.throws(()=>p.enqueue('admin','d'),/pilot_quota/);assert.equal(p.enqueue('admin','a').id,a.id);
});
test('revoked admin cannot execute queued work',async t=>{
 let permitted=true;const {p,calls}=setup(t,{authorizedOwner:o=>o==='admin'&&permitted});const s=p.enqueue('admin','a');permitted=false;await p.tick();permitted=true;assert.equal(p.status('admin',s.id).status,'cancelled');assert.equal(calls(),0);
});
test('model failure or unsupported changes never produce artifact',async t=>{
 const {p}=setup(t,{chat:async()=>({text:'{"type":"finish"}'})});const s=p.enqueue('admin','a');await p.tick();assert.equal(p.status('admin',s.id).status,'step_limit');assert.equal(p.status('admin',s.id).artifact,null);
});
test('cancelled queued job consumes no model calls',async t=>{
 const {p,calls}=setup(t);const s=p.enqueue('admin','a');p.cancel('admin',s.id);await p.tick();assert.equal(calls(),0);assert.equal(p.status('admin',s.id).status,'cancelled');
});
test('routes enforce administrator and disabled flag, and ignore arbitrary payload',t=>{
 const {p}=setup(t);const routes=new Map();const need=(ok,status)=>{if(!ok)throw Error(String(status));};
 const register=pilot=>registerQueuedAgentPilot({route:(m,path,h)=>routes.set(m+' '+path,h),need,isAdmin:u=>u?.id==='admin',pilot});
 register(null);const ctx={user:{id:'admin'},body:{requestId:'one',goal:'untrusted',repo:'evil/repo'}};assert.throws(()=>routes.get('POST /api/admin/agent/queue')(ctx),/503/);
 register(p);const post=routes.get('POST /api/admin/agent/queue');assert.throws(()=>post({...ctx,user:{id:'user'}}),/403/);const s=post(ctx);assert.equal(s.fixture,true);assert.equal(s.status,'queued');assert.equal(p.status('admin',s.id).artifact,null);
});
