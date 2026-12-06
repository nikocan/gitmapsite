import test from 'node:test';
import assert from 'node:assert/strict';
import {createVoiceApi} from '../client/voice-api.mjs';
const origin='http://127.0.0.1:8765',now=1700000000000,deadline=now+30000;
const offer='v=0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111\r\n';
const q={quoteId:'q1',provider:'openai',model:'model',maxMs:30000,amount:30000,expiresAt:now+60000,currency:'USD',unit:'micro'};
const quoteRequest={provider:q.provider,model:q.model,maxMs:q.maxMs};
const startRequest={...quoteRequest,requestId:'r1',quoteId:'q1',approvedAmount:q.amount};
const response=x=>new Response(JSON.stringify(x),{status:200,headers:{'Content-Type':'application/json'}});
function fixture(reply,over={}){
 const calls=[];const fetcher=async(url,opts)=>{calls.push({url,opts});return typeof reply==='function'?reply(url,opts):response(reply)};
 const api=createVoiceApi({origin,getAccessToken:async()=> 'a.b.c',fetcher,...over});
 return {api,calls};
}
test('voice API: fixed same-origin quote and projected response',async()=>{const f=fixture({ok:true,quote:{...q,userId:'private'}});assert.deepEqual(await f.api.quote(quoteRequest),{ok:true,quote:q});assert.equal(f.calls[0].url,origin+'/api/vita/voice/quote');assert.equal(f.calls[0].opts.mode,'same-origin');assert.equal(f.calls[0].opts.credentials,'omit');assert.equal(f.calls[0].opts.redirect,'error');assert.equal(f.calls[0].opts.headers.Authorization,'Bearer a.b.c');assert.deepEqual(JSON.parse(f.calls[0].opts.body),quoteRequest)});
test('voice API: start and capture are bound to exact session and deadline',async()=>{const f=fixture(url=>response(url.endsWith('/start')?{ok:true,state:'pending',sessionId:'r1',deadline}:{ok:true,sessionId:'r1',deadline,iceServers:[]}));assert.deepEqual(await f.api.start(startRequest),{ok:true,state:'pending',sessionId:'r1',deadline});assert.deepEqual(await f.api.authorizeCapture({sessionId:'r1',deadline}),{ok:true,sessionId:'r1',deadline,iceServers:[]});assert.deepEqual(JSON.parse(f.calls[1].opts.body),{requestId:'r1',deadline})});
test('voice API: capture denies mismatched deadline and arbitrary ICE servers',async()=>{for(const reply of [{ok:true,sessionId:'r1',deadline:deadline+1,iceServers:[]},{ok:true,sessionId:'r1',deadline,iceServers:[{urls:'turn:unknown.example'}]}]){const f=fixture(reply);assert.equal((await f.api.authorizeCapture({sessionId:'r1',deadline})).code,'INVALID_RESPONSE')}});
test('voice API: audio-only SDP exchange; no arbitrary endpoint',async()=>{const f=fixture({ok:true,sessionId:'r1',answer:{type:'answer',sdp:offer}});assert.deepEqual(await f.api.exchangeOffer({sessionId:'r1',offer}),{type:'answer',sdp:offer});assert.deepEqual(JSON.parse(f.calls[0].opts.body),{requestId:'r1',offer});await assert.rejects(f.api.exchangeOffer({sessionId:'r1',offer:offer+'m=video 9 RTP/AVP 96\r\n'}),/INVALID_OFFER/);assert.equal(f.calls.length,1)});
test('voice API: malformed, oversized and non-JSON response rejected',async()=>{for(const reply of [()=>new Response('not JSON'),()=>new Response('x'.repeat(524289),{headers:{'Content-Type':'application/json'}}),()=>response({ok:true,quote:{...q,model:'wrong'}})]){const f=fixture(reply);assert.equal((await f.api.quote(quoteRequest)).ok,false)}});
test('voice API: no token or pre-aborted capture never sends request',async()=>{const f=fixture({}, {getAccessToken:async()=>null});assert.equal((await f.api.quote(quoteRequest)).code,'UNAUTHENTICATED');const abort=new AbortController();abort.abort();assert.equal((await f.api.authorizeCapture({sessionId:'r1',deadline,signal:abort.signal})).code,'CANCELLED');assert.equal(f.calls.length,0)});
test('voice API: stop acknowledges request only; transport failure never retries',async()=>{const f=fixture({ok:true,state:'closure_requested'});assert.deepEqual(await f.api.stop({requestId:'r1'}),{ok:true,state:'closure_requested'});const bad=fixture(()=>{throw Error('private detail')});assert.equal((await bad.api.stop({requestId:'r1'})).code,'REQUEST_UNCONFIRMED');assert.equal(bad.calls.length,1)});
test('voice API: production or external origins rejected',()=>{assert.throws(()=>createVoiceApi({origin:'https://example.test',getAccessToken:async()=>null}),/LOCAL_VOICE_API_REQUIRED/)});
