import test from 'node:test';
import assert from 'node:assert/strict';
import {exchangeRealtime,callId} from '../server/openai-realtime.mjs';
const offer='v=0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111\r\n';
const now=1700000000000,claim={status:'dispatching',provider:'openai',claimId:'claim1',model:'approved-model',deadline:now+20000};
const config={enabled:true,apiKey:'test-only',models:['approved-model']};
function fixture(over={}){
 const calls=[];
 const run=(extra={})=>exchangeRealtime({claim,offer,config,clock:()=>now,timeoutSignal:()=>new AbortController().signal,fetcher:async(url,opts)=>{calls.push({url,opts});return new Response(offer,{status:201,headers:{Location:'/v1/realtime/calls/rtc_test'}})},...over,...extra});
 return {run,calls};
}
test('realtime: approved claim creates a fixed endpoint multipart offer',async()=>{const f=fixture();const r=await f.run();assert.equal(r.kind,'accepted');assert.equal(r.providerSessionId,'rtc_test');assert.equal(r.answer.sdp,offer);assert.equal(f.calls.length,1);const c=f.calls[0];assert.equal(c.url,'https://api.openai.com/v1/realtime/calls');assert.equal(c.opts.redirect,'error');assert.equal(c.opts.body.get('sdp'),offer);assert.equal(JSON.parse(c.opts.body.get('session')).model,'approved-model');assert.equal(c.opts.headers.Authorization,'Bearer test-only')});
test('realtime: disabled, unknown model, expired claim, video or invalid offer denies without network',async()=>{const f=fixture();for(const extra of [{config:{...config,enabled:false}},{claim:{...claim,model:'unapproved'}},{claim:{...claim,deadline:now}},{claim:{...claim,status:'pending'}},{offer:offer+'m=video 9 RTP/AVP 96\r\n'},{offer:'bad'}])assert.equal((await f.run(extra)).kind,'not_dispatched');assert.equal(f.calls.length,0)});
test('realtime: accepts only documented call location paths',()=>{assert.equal(callId('/v1/realtime/calls/rtc_test'),'rtc_test');assert.equal(callId('https://api.openai.com/v1/realtime/calls/rtc_test'),'rtc_test');assert.equal(callId('https://other.example/v1/realtime/calls/rtc_test'),null);assert.equal(callId('/v1/realtime/calls/rtc_test?x=1'),null)});
test('realtime: upstream error and missing location uncertain, no retry',async()=>{let n=0;const f=fixture({fetcher:async()=>{n++;return new Response('untrusted detail',{status:500})}});assert.equal((await f.run()).kind,'uncertain');assert.equal(n,1)});
test('realtime: malformed answer retains provider call identifier',async()=>{const f=fixture({fetcher:async()=>new Response('bad',{status:201,headers:{Location:'/v1/realtime/calls/rtc_test'}})});assert.deepEqual(await f.run(),{kind:'uncertain',reason:'ANSWER_UNUSABLE',providerSessionId:'rtc_test'})});
test('realtime: oversized body retains reconciliation identity',async()=>{const f=fixture({fetcher:async()=>new Response('x'.repeat(262145),{status:201,headers:{Location:'/v1/realtime/calls/rtc_test'}})});assert.deepEqual(await f.run(),{kind:'uncertain',reason:'UPSTREAM_UNCERTAIN',providerSessionId:'rtc_test'})});
test('realtime: transport failure is uncertain, not free cancellation',async()=>{const f=fixture({fetcher:async()=>{throw Error('private upstream error')}});assert.deepEqual(await f.run(),{kind:'uncertain',reason:'UPSTREAM_UNCERTAIN'})});
