import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createPostgresOfferStore} from '../server/postgres-offer-store.mjs';
const now=1700000000000;
const userId='00000000-0000-0000-0000-000000000001',tenantId='10000000-0000-0000-0000-000000000001',authSessionId='20000000-0000-0000-0000-000000000001',claimId='30000000-0000-0000-0000-000000000001';
const offer='v=0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111\r\n';
const key={userId,tenantId,authSessionId,requestId:'r1'};
function fixture(rows=[{claim_id:claimId,model:'model',deadline:new Date(now+30000)}],session={id:authSessionId,userId,revoked:false,expiresAt:now+60000}){
 const calls=[],releases=[];
 const query=async(sql,params)=>{calls.push({sql,params});return {rows}};
 const pool={query,connect:async()=>({query,release:x=>releases.push(x)})};
 const store=createPostgresOfferStore({pool,clock:()=>now,readSession:async()=>session});
 return {store,calls,releases};
}
test('offer store: exact SDP digest bound transactionally, raw SDP not stored',async()=>{const f=fixture();const r=await f.store.claimOffer({...key,offer});assert.equal(r.ok,true);assert.equal(r.claimId,claimId);assert.equal(r.job.deadline,now+30000);assert.equal(r.job.provider,'openai');assert.deepEqual(f.calls[1].params.slice(0,4),[userId,tenantId,'r1',authSessionId]);assert.equal(f.calls[1].params[5],createHash('sha256').update(offer).digest('hex'));assert.equal(JSON.stringify(f.calls).includes(offer),false);assert.equal(f.calls.at(-1).sql,'COMMIT')});
test('offer store: invalid video or revoked session denied before SQL',async()=>{const f=fixture([], {id:authSessionId,userId,revoked:true,expiresAt:now+60000});assert.equal((await f.store.claimOffer({...key,offer})).ok,false);assert.equal(f.calls.length,0);const g=fixture();assert.equal((await g.store.claimOffer({...key,offer:offer+'m=video 9 RTP/AVP 96\r\n'})).ok,false);assert.equal(g.calls.length,0)});
test('offer store: missing claim rolls back and releases connection',async()=>{const f=fixture([]);assert.equal((await f.store.claimOffer({...key,offer})).ok,false);assert.equal(f.calls.at(-1).sql,'ROLLBACK');assert.deepEqual(f.releases,[false])});
test('offer store: delivery checks exact owner, claim and provider call',async()=>{const f=fixture([{allowed:true}]);assert.equal(await f.store.authorizeDelivery({...key,claimId,providerSessionId:'rtc_test'}),true);assert.deepEqual(f.calls[0].params.slice(0,6),[userId,tenantId,'r1',authSessionId,claimId,'rtc_test']);assert.equal(f.calls[0].sql.includes("c.state='open'"),true);assert.equal(f.calls[0].sql.includes("b.state='reserved'"),true)});
test('offer store: invalid or expired delivery authorization denied',async()=>{const f=fixture([],{id:authSessionId,userId,revoked:false,expiresAt:now});assert.equal(await f.store.authorizeDelivery({...key,claimId,providerSessionId:'rtc_test'}),false);assert.equal(f.calls.length,0);const g=fixture([{allowed:false}]);assert.equal(await g.store.authorizeDelivery({...key,claimId,providerSessionId:'rtc_test'}),false)});
