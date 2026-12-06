import test from 'node:test';
import assert from 'node:assert/strict';
import {createCallControls} from '../client/call-controls.mjs';
const now=1700000000000,req={provider:'openai',model:'demo',maxMs:30000};
const quote={...req,quoteId:'q1',amount:30000,expiresAt:now+60000,currency:'USD',unit:'micro'};
const approval={quoteId:'q1',approvedAmount:30000,consent:true};
function fixture(){
 const events=[],calls=[];let time=now;
 const api={quote:async x=>{calls.push(['quote',x]);return {ok:true,quote}},start:async x=>{calls.push(['start',x]);return {ok:true,state:'pending',sessionId:'r1',deadline:time+30000}},stop:async x=>{calls.push(['stop',x]);return {ok:true,state:'closure_requested'}}};
 const transport={start:async x=>{calls.push(['transport',x]);return {ok:true,sessionId:x.sessionId}},stop:()=>calls.push(['local-stop'])};
 const c=createCallControls({api,transport,makeRequestId:()=>'r1',clock:()=>time,onChange:e=>events.push(e.phase)});
 return {c,api,transport,events,calls,advance:x=>{time+=x}};
}
test('call controls: explicit quote approval precedes reservation and transport',async()=>{const f=fixture();assert.equal((await f.c.requestQuote(req)).ok,true);assert.equal((await f.c.approve(approval)).ok,true);assert.deepEqual(f.calls.map(x=>x[0]),['quote','start','transport']);assert.deepEqual(f.events,['quoting','quoted','reserving','connecting','active']);assert.equal(f.calls[1][1].approvedAmount,30000)});
test('call controls: wrong approval or missing consent never opens transport',async()=>{const f=fixture();await f.c.requestQuote(req);for(const a of [{...approval,approvedAmount:1},{...approval,consent:false},{...approval,quoteId:'other'}])assert.equal((await f.c.approve(a)).code,'APPROVAL_REQUIRED');assert.equal(f.calls.length,1)});
test('call controls: expired quote must be refreshed',async()=>{const f=fixture();await f.c.requestQuote(req);f.advance(60000);assert.equal((await f.c.approve(approval)).code,'QUOTE_EXPIRED');assert.equal(f.c.status().phase,'idle')});
test('call controls: rejected or ambiguous reservation blocks repeat start',async()=>{const f=fixture();f.api.start=async()=>({ok:false});await f.c.requestQuote(req);assert.equal((await f.c.approve(approval)).code,'START_UNCONFIRMED');assert.equal(f.c.status().phase,'reconciliation');assert.equal((await f.c.requestQuote(req)).code,'BUSY');assert.equal(f.calls.some(x=>x[0]==='transport'),false)});
test('call controls: local stop occurs before server closure request',async()=>{const f=fixture();await f.c.requestQuote(req);await f.c.approve(approval);assert.equal((await f.c.stop()).state,'closure_requested');assert.deepEqual(f.calls.slice(-2).map(x=>x[0]),['local-stop','stop']);assert.equal(f.c.status().phase,'closure_requested')});
test('call controls: failed transport requests closure',async()=>{const f=fixture();f.transport.start=async()=>({ok:false});await f.c.requestQuote(req);assert.equal((await f.c.approve(approval)).code,'CONNECTION_FAILED');assert.equal(f.c.status().phase,'closure_requested')});
test('call controls: failed stop does not claim termination',async()=>{const f=fixture();await f.c.requestQuote(req);await f.c.approve(approval);f.api.stop=async()=>({ok:false});assert.equal((await f.c.stop()).code,'CLOSURE_UNCONFIRMED');assert.equal(f.c.status().phase,'reconciliation')});
test('call controls: stop during reservation never starts transport',async()=>{const f=fixture();let release;f.api.start=()=>new Promise(r=>{release=r});await f.c.requestQuote(req);const pending=f.c.approve(approval);await f.c.stop();release({ok:true,state:'pending',sessionId:'r1',deadline:now+30000});assert.equal((await pending).code,'CANCELLED');assert.equal(f.calls.some(x=>x[0]==='transport'),false)});
test('call controls: provider quote mismatch denied',async()=>{const f=fixture();f.api.quote=async()=>({ok:true,quote:{...quote,model:'other'}});assert.equal((await f.c.requestQuote(req)).code,'QUOTE_UNAVAILABLE');assert.equal(f.c.status().phase,'idle')});
