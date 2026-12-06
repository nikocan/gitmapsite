import test from 'node:test';
import assert from 'node:assert/strict';
import {request} from 'node:http';
import {createVitaRuntime} from '../server/runtime-gateway.mjs';
import {createLedger} from '../server/budget-core.mjs';
const now=1700000000000,origin='http://127.0.0.1:8765',issuer='https://example.test/auth/v1',token='Bearer a.b.c';
const userId='00000000-0000-0000-0000-000000000001',tenantId='10000000-0000-0000-0000-000000000001',sessionId='20000000-0000-0000-0000-000000000001';
const offer='v=0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111\r\n';
function fixture(){
 const session={id:sessionId,userId,tenantId,revoked:false,expiresAt:now+300000};
 const profile={userId,tenantId,status:'active',adultEligible:true};
 const grants=[{userId,tenantId,scope:'microphone.live',status:'granted',policyVersion:'vita-consent-v1',grantedAt:now-1000,expiresAt:now+300000}];
 const auth={getClaims:async()=>({data:{claims:{sub:userId,session_id:sessionId,iss:issuer,aud:'authenticated',role:'authenticated',is_anonymous:false,exp:(now+300000)/1000}}}),getUser:async()=>({data:{user:{id:userId,is_anonymous:false}}})};
 let ledger=createLedger({userId,tenantId,period:'2023-11',limit:1000000}),quote,job,accepted=false,stopped=false,consumed=false;
 const store={saveQuote:async x=>{assert.equal(x.userId,userId);quote=x.quote;return true},
 transaction:async fn=>fn({loadContext:async()=>({sessionId,session,profile,grants}),loadQuote:async()=>consumed?null:quote,findStart:async()=>job,loadLedger:async()=>ledger,saveStart:async x=>{ledger=x.ledger;job={...x.job,authSessionId:x.authSessionId};consumed=true;return true}}),
 claimOffer:async x=>{if(!job||job.requestId!==x.requestId||job.status!=='pending'||x.authSessionId!==sessionId||grants[0].status!=='granted')return {ok:false};job.status='dispatching';return {ok:true,claimId:'c1',job}},
 recordExchange:async x=>{assert.equal(x.providerSessionId,'rtc_test');accepted=x.state==='accepted';return true},
 authorizeCapture:async x=>Boolean(job&&job.requestId===x.requestId&&job.authSessionId===x.authSessionId&&job.deadline===x.deadline&&job.status==='pending'&&grants[0].status==='granted'&&!stopped),
 authorizeDelivery:async()=>accepted,
 requestClosure:async()=>true,recordClosure:async()=>true,
 requestStop:async x=>{if(!job||x.requestId!==job.requestId||x.userId!==userId)return false;stopped=true;return true}};
 let calls=0;
 const deps={origin,enabled:true,auth,issuer,readContext:async()=>({session,profile}),store,clock:()=>now,quoteId:()=>'q1',catalog:[{provider:'openai',model:'model',version:'v1',enabled:true,enforceableBound:true,verifiedAt:now-1000,validUntil:now+300000,maxMs:60000,microPerSecond:1000,setupMicro:0}],config:{enabled:true,models:['model']},exchange:async()=>{calls++;return {kind:'accepted',providerSessionId:'rtc_test',answer:{type:'answer',sdp:offer}}},hangup:async()=>({kind:'closed'})};
 return {deps,grants,calls:()=>calls,stopped:()=>stopped};
}
async function runServer(deps,fn){
 const s=createVitaRuntime(deps);
 await new Promise((resolve,reject)=>{s.once('error',reject);s.listen(0,'127.0.0.1',resolve)});
 const send=(route,data,options={})=>new Promise((resolve,reject)=>{
  const raw=JSON.stringify(data??{}),method=options.method||'POST';
  const req=request({hostname:'127.0.0.1',port:s.address().port,path:'/api/vita/voice/'+route,method,headers:{host:'127.0.0.1:8765',origin,authorization:token,'content-type':'application/json','content-length':Buffer.byteLength(raw),...options.headers}},res=>{let text='';res.on('data',c=>text+=c);res.on('end',()=>resolve({status:res.statusCode,body:JSON.parse(text),headers:res.headers}))});
  req.on('error',reject);req.end(raw);
 });
 try{await fn(send)}finally{await new Promise(resolve=>s.close(resolve))}
}
test('runtime: actual loopback HTTP quote -> reservation -> SDP -> stop with mock provider',async()=>{
 const f=fixture();await runServer(f.deps,async send=>{
  const q=await send('quote',{provider:'openai',model:'model',maxMs:30000});
  assert.equal(q.status,200);assert.equal(q.body.quote.amount,30000);assert.equal(q.body.quote.quoteId,'q1');assert.equal(Object.hasOwn(q.body.quote,'userId'),false);
  const start={requestId:'r1',quoteId:'q1',provider:'openai',model:'model',approvedAmount:30000,maxMs:30000};
  assert.equal((await send('start',{...start,approvedAmount:1})).body.code,'QUOTE_UNAVAILABLE');
  const pending=await send('start',start);assert.equal(pending.status,200);assert.equal(pending.body.state,'pending');
  assert.equal(f.calls(),0);
  const answer=await send('offer',{requestId:'r1',offer});assert.equal(answer.status,200);assert.equal(answer.body.answer.sdp,offer);assert.equal(f.calls(),1);
  assert.equal((await send('offer',{requestId:'r1',offer})).status,409);assert.equal(f.calls(),1);
  const stop=await send('stop',{requestId:'r1'});assert.equal(stop.body.state,'closure_requested');assert.equal(f.stopped(),true);
 });
});
test('runtime: origin, JWT, extra identity fields and model denied',async()=>{
 const f=fixture();await runServer(f.deps,async send=>{
  const data={provider:'openai',model:'model',maxMs:30000};
  assert.equal((await send('quote',data,{headers:{origin:'https://evil.test'}})).status,403);
  assert.equal((await send('quote',data,{headers:{authorization:'bad'}})).status,401);
  assert.equal((await send('quote',{...data,userId:'foreign'})).status,400);
  assert.equal((await send('quote',{...data,model:'other'})).body.code,'MODEL_UNAVAILABLE');
  assert.equal((await send('quote',data,{headers:{'content-type':'text/plain'}})).status,415);
  assert.equal(f.calls(),0);
 });
});
test('runtime: disabled by default, stop does not claim successful termination',async()=>{
 const f=fixture();await runServer({...f.deps,enabled:false},async send=>{
  assert.equal((await send('status',{}, {method:'GET'})).body.enabled,false);
  assert.equal((await send('quote',{provider:'openai',model:'model',maxMs:30000})).status,503);
  assert.equal((await send('stop',{requestId:'r1'})).body.code,'STOP_UNAVAILABLE');
  assert.equal(f.calls(),0);
 });
});
test('runtime: revoked consent prevents reservation',async()=>{
 const f=fixture();await runServer(f.deps,async send=>{
  await send('quote',{provider:'openai',model:'model',maxMs:30000});f.grants[0].status='revoked';
  const r=await send('start',{requestId:'r1',quoteId:'q1',provider:'openai',model:'model',approvedAmount:30000,maxMs:30000});
  assert.equal(r.body.code,'CONSENT_REQUIRED');assert.equal(f.calls(),0);
 });
});
test('runtime: non-loopback origin rejected',()=>{assert.throws(()=>createVitaRuntime({origin:'https://example.com'}),/LOCAL_ORIGIN_REQUIRED/)});

test('runtime: capture requires exact pending reservation and fresh consent',async()=>{
 const f=fixture();await runServer(f.deps,async send=>{
  const pre={requestId:'r1',deadline:now+30000};
  assert.equal((await send('capture',pre)).body.code,'CAPTURE_DENIED');
  await send('quote',{provider:'openai',model:'model',maxMs:30000});
  const pending=await send('start',{requestId:'r1',quoteId:'q1',provider:'openai',model:'model',approvedAmount:30000,maxMs:30000});
  assert.equal(pending.status,200);
  assert.equal((await send('capture',{...pre,deadline:pre.deadline+1})).status,403);
  assert.deepEqual((await send('capture',pre)).body,{ok:true,sessionId:'r1',deadline:pre.deadline,iceServers:[]});
  f.grants[0].status='revoked';
  assert.equal((await send('capture',pre)).body.code,'CAPTURE_DENIED');
  assert.equal(f.calls(),0);
 });
});
