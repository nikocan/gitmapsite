import test from 'node:test';
import assert from 'node:assert/strict';
import {sweepRealtime} from '../server/realtime-watchdog.mjs';
const now=1700000000000;
const job={userId:'u1',tenantId:'t1',requestId:'r1',closureClaimId:'c1',provider:'openai',providerSessionId:'rtc_test',status:'closing',reason:'deadline',claimExpiresAt:now+20000};
function fixture(jobs=[job]){
 const calls=[],records=[],claims=[];
 const store={claimClosures:async x=>{claims.push(x);return jobs},recordClosure:async x=>{records.push(x);return true}};
 const run=(extra={})=>sweepRealtime({store,config:{enabled:false},clock:()=>now,hangup:async x=>{calls.push(x);return {kind:'closed'}},...extra});
 return {run,store,calls,records,claims};
}
test('watchdog: claimed deadline closure records scoped result even when starts disabled',async()=>{const f=fixture();const r=await f.run();assert.equal(r.ok,true);assert.equal(r.summary.confirmed,1);assert.deepEqual(f.claims,[{now,limit:10}]);assert.equal(f.calls[0].config.enabled,false);assert.deepEqual(f.records[0],{userId:'u1',tenantId:'t1',requestId:'r1',closureClaimId:'c1',providerSessionId:'rtc_test',closed:true,observedAt:now})});
test('watchdog: empty batch and bounded limits',async()=>{const f=fixture([]);assert.equal((await f.run()).ok,true);for(const limit of [0,26,1.5])assert.equal((await f.run({limit})).code,'INVALID_SWEEP');assert.equal(f.calls.length,0)});
test('watchdog: overfull batch rejects without dispatch',async()=>{const f=fixture([job,{...job,requestId:'r2',providerSessionId:'rtc_second'}]);assert.equal((await f.run({limit:1})).code,'INVALID_BATCH');assert.equal(f.calls.length,0)});
test('watchdog: expired claim, unsupported reason and invalid provider are ignored',async()=>{const f=fixture([{...job,claimExpiresAt:now},{...job,providerSessionId:'rtc_two',reason:'unknown'},{...job,providerSessionId:'rtc_three',provider:'other'}]);const r=await f.run();assert.equal(r.ok,false);assert.equal(r.summary.invalid,3);assert.equal(f.calls.length,0)});
test('watchdog: duplicate call IDs never dispatch',async()=>{const f=fixture([job,{...job,userId:'u2',tenantId:'t2',requestId:'r2',closureClaimId:'c2'}]);const r=await f.run();assert.equal(r.summary.invalid,2);assert.equal(f.calls.length,0)});
test('watchdog: failed hangup stays unconfirmed with no inline retry',async()=>{const f=fixture();let count=0;const r=await f.run({hangup:async()=>{count++;throw Error('private upstream detail')}});assert.equal(r.ok,false);assert.equal(r.summary.unconfirmed,1);assert.equal(count,1);assert.equal(f.records[0].closed,false)});
test('watchdog: durable write failure surfaced, not reported as success',async()=>{const f=fixture();f.store.recordClosure=async()=>false;const r=await f.run();assert.equal(r.ok,false);assert.equal(r.summary.recordFailures,1);assert.equal(r.summary.confirmed,1)});
test('watchdog: later expired claim is not sent after earlier slow closure',async()=>{const f=fixture([job,{...job,requestId:'r2',closureClaimId:'c2',providerSessionId:'rtc_second'}]);let time=now,count=0;const r=await f.run({clock:()=>time,hangup:async()=>{count++;time=job.claimExpiresAt;return {kind:'closed'}}});assert.equal(count,1);assert.equal(r.summary.invalid,1)});
test('watchdog: unavailable store fails closed',async()=>{const f=fixture();f.store.claimClosures=async()=>{throw Error('private database error')};assert.deepEqual(await f.run(),{ok:false,code:'STORE_UNAVAILABLE'});assert.equal(f.calls.length,0)});
