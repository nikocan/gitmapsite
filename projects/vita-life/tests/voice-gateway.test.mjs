import test from 'node:test';
import assert from 'node:assert/strict';
import {prepareVoiceStart} from '../server/voice-gateway.mjs';
import {createLedger} from '../server/budget-core.mjs';
const now=1700000000000;
const scope={userId:'u1',tenantId:'t1'};
const request={requestId:'r1',quoteId:'q1',provider:'voice',model:'eco',approvedAmount:500000,maxMs:30000};
const identity={ok:true,sessionId:'sid1',session:{...scope,expiresAt:now+60000}};
function fixture(){
 const ctx={sessionId:'sid1',session:{...scope,revoked:false,expiresAt:now+60000},profile:{...scope,status:'active',adultEligible:true},grants:[{...scope,scope:'microphone.live',policyVersion:'vita-consent-v1',status:'granted',grantedAt:now-1000,expiresAt:now+60000}]};
 const q={...scope,quoteId:'q1',provider:'voice',model:'eco',enabled:true,amount:500000,maxMs:30000,expiresAt:now+10000,period:'2023-11'};
 let ledger=createLedger({...scope,period:q.period,limit:800000});
 const starts=new Map(),writes=[];
 let lock=Promise.resolve();
 const tx={loadContext:async()=>ctx,loadQuote:async()=>q,findStart:async({requestId})=>starts.get(requestId),loadLedger:async()=>ledger,saveStart:async data=>{assert.equal(data.expectedRevision,ledger.revision);ledger=data.ledger;starts.set(data.session.id,data.job);writes.push(data);return true}};
 const store={transaction(fn){const result=lock.then(()=>fn(tx));lock=result.catch(()=>{});return result}};
 const run=(extra={})=>prepareVoiceStart({request,identity,store,clock:()=>now,...extra});
 return {ctx,q,tx,run,writes};
}
test('gateway: atomic start plan reserves funds and queues exactly one pending job',async()=>{const f=fixture();const r=await f.run();assert.equal(r.ok,true);assert.equal(r.state,'pending');assert.equal(r.budget.reserved,500000);assert.equal(f.writes.length,1);assert.equal(f.writes[0].job.status,'pending');assert.equal(f.writes[0].session.deadline,now+30000);assert.equal(f.writes[0].authSessionId,'sid1')});
test('gateway: no duplicate pending job for concurrent identical starts',async()=>{const f=fixture();const results=await Promise.all([f.run(),f.run()]);assert.equal(results.filter(x=>x.ok).length,1);assert.equal(results.find(x=>!x.ok).code,'ALREADY_RESERVED');assert.equal(f.writes.length,1)});
test('gateway: fresh session, adult and microphone consent required',async()=>{for(const mutate of [f=>{f.ctx.session.revoked=true},f=>{f.ctx.profile.adultEligible=false},f=>{f.ctx.grants=[]}]){const f=fixture();mutate(f);assert.equal((await f.run()).ok,false);assert.equal(f.writes.length,0)}});
test('gateway: no unapproved model, price increase, stale or foreign quote',async()=>{for(const mutate of [f=>{f.q.model='premium'},f=>{f.q.amount++},f=>{f.q.expiresAt=now},f=>{f.q.tenantId='other'},f=>{f.q.enabled=false}]){const f=fixture();mutate(f);assert.equal((await f.run()).code,'QUOTE_UNAVAILABLE');assert.equal(f.writes.length,0)}});
test('gateway: maximum session must fit identity and consent validity',async()=>{const f=fixture();f.ctx.grants[0].expiresAt=now+10000;assert.equal((await f.run()).code,'SESSION_DURATION_EXCEEDS_PERMISSION');assert.equal(f.writes.length,0)});
test('gateway: available funds checked under mock serialized transaction',async()=>{const f=fixture();const results=await Promise.all([f.run(),f.run({request:{...request,requestId:'r2'}})]);assert.equal(results.filter(x=>x.ok).length,1);assert.equal(results.find(x=>!x.ok).code,'BUDGET_EXCEEDED');assert.equal(f.writes.length,1)});
test('gateway: storage failure denies start and does not return provider credentials',async()=>{const f=fixture();f.tx.saveStart=async()=>false;assert.deepEqual(await f.run(),{ok:false,code:'START_UNAVAILABLE'});assert.equal(f.writes.length,0)});
test('gateway: missing identity or invalid request fails before storage access',async()=>{const f=fixture();assert.equal((await f.run({identity:null})).code,'UNAUTHENTICATED');assert.equal((await f.run({request:{...request,approvedAmount:-1}})).code,'INVALID_REQUEST');assert.equal(f.writes.length,0)});
