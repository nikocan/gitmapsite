import test from 'node:test';
import assert from 'node:assert/strict';
import {dispatchVoice} from '../server/provider-worker.mjs';
const now=1700000000000,scope={userId:'u1',tenantId:'t1'},requestId='r1';
function fixture(){
 const job={...scope,requestId,sessionId:'s1',provider:'voice',model:'eco',status:'dispatching',deadline:now+30000};
 let claimed=false,calls=0;
 const outcomes=[];
 const store={async claim(){if(claimed)return {ok:false};claimed=true;return {ok:true,job,claimId:'c1'}},async markOutcome(x){outcomes.push(x);return true}};
 const adapter={enabled:true,models:['eco'],async start(x){calls++;assert.equal(x.idempotencyKey,'t1:u1:r1');assert.equal(x.model,'eco');return {kind:'accepted',providerSessionId:'p1'}}};
 const providers=new Map([['voice',adapter]]);
 const run=(extra={})=>dispatchVoice({scope,requestId,store,providers,clock:()=>now,...extra});
 return {run,job,store,adapter,outcomes,calls:()=>calls};
}
test('dispatch: accepted job is claimed and recorded once',async()=>{const f=fixture();assert.deepEqual(await f.run(),{ok:true,state:'accepted',sessionId:'s1'});assert.equal(f.calls(),1);assert.equal(f.outcomes[0].claimId,'c1');assert.equal(f.outcomes[0].outcome.kind,'accepted');assert.equal((await f.run()).code,'NOT_CLAIMED');assert.equal(f.calls(),1)});
test('dispatch: simultaneous duplicate starts call provider only once in mock store',async()=>{const f=fixture();const results=await Promise.all([f.run(),f.run()]);assert.equal(results.filter(x=>x.ok).length,1);assert.equal(f.calls(),1)});
test('dispatch: expired claim never calls provider',async()=>{const f=fixture();f.job.deadline=now;assert.equal((await f.run()).code,'DEADLINE_EXPIRED');assert.equal(f.calls(),0);assert.equal(f.outcomes[0].outcome.kind,'not_dispatched')});
test('dispatch: disabled and unknown models fail without fallback',async()=>{for(const change of [f=>f.adapter.enabled=false,f=>f.job.model='premium',f=>f.job.provider='other']){const f=fixture();change(f);assert.equal((await f.run()).code,'PROVIDER_UNAVAILABLE');assert.equal(f.calls(),0);assert.equal(f.outcomes[0].outcome.kind,'not_dispatched')}});
test('dispatch: provider error remains uncertain, never retries',async()=>{const f=fixture();f.adapter.start=async()=>{throw Error('private provider error')};assert.equal((await f.run()).code,'RECONCILIATION_REQUIRED');assert.equal(f.outcomes[0].outcome.kind,'uncertain');assert.equal(JSON.stringify(f.outcomes).includes('private provider error'),false);assert.equal((await f.run()).code,'NOT_CLAIMED')});
test('dispatch: only trusted proof distinguishes no-charge rejection',async()=>{const f=fixture();f.adapter.start=async()=>({kind:'rejected_no_charge',evidenceId:'proof1'});assert.equal((await f.run()).code,'PROVIDER_REJECTED');assert.equal(f.outcomes[0].outcome.evidenceId,'proof1');const g=fixture();g.adapter.start=async()=>({kind:'rejected_no_charge'});assert.equal((await g.run()).code,'RECONCILIATION_REQUIRED');assert.equal(g.outcomes[0].outcome.kind,'uncertain')});
test('dispatch: failed durable outcome after provider acceptance is uncertain',async()=>{const f=fixture();f.store.markOutcome=async()=>false;assert.equal((await f.run()).code,'RECONCILIATION_REQUIRED');assert.equal(f.calls(),1);assert.equal((await f.run()).code,'NOT_CLAIMED')});
test('dispatch: wrong tenant claim and unavailable store fail closed',async()=>{const f=fixture();f.job.tenantId='other';assert.equal((await f.run()).code,'INVALID_CLAIM');assert.equal(f.calls(),0);const g=fixture();g.store.claim=async()=>{throw Error('db unavailable')};assert.equal((await g.run()).code,'CLAIM_UNAVAILABLE');assert.equal(g.calls(),0)});
