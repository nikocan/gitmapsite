import test from 'node:test';
import assert from 'node:assert/strict';
import {request} from 'node:http';
import {createPostgresRuntime} from '../server/postgres-runtime.mjs';
const now=1700000000000,origin='http://127.0.0.1:8765',issuer='https://example.test/auth/v1';
const userId='00000000-0000-0000-0000-000000000001',tenantId='10000000-0000-0000-0000-000000000001',sessionId='20000000-0000-0000-0000-000000000001';
const claimId='30000000-0000-0000-0000-000000000001',offer='v=0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111\r\n';
function fixture({enabled=true}={}){
 const calls=[];let revoked=false,stop=false,quoted=false,pending=false,claimed=false,accepted=false,providerCalls=0;
 const auth={getClaims:async()=>({data:{claims:{sub:userId,session_id:sessionId,iss:issuer,aud:'authenticated',role:'authenticated',is_anonymous:false,exp:(now+300000)/1000}}}),getUser:async()=>({data:{user:{id:userId,is_anonymous:false}}})};
 const query=async(sql,params)=>{
  calls.push({sql,params});let rows=[];
  if(sql.includes('select user_id,tenant_id,status'))rows=[{user_id:userId,tenant_id:tenantId,status:'active',adult_eligible:true}];
  else if(sql.includes('insert into vita_private.voice_quotes')){quoted=true;rows=[{quote_id:'q1'}]}
  else if(sql.includes('consume_voice_quote')){if(quoted&&!pending){pending=true;rows=[{result:'QUEUED',deadline:new Date(now+30000)}]}else rows=[{result:'QUOTE_UNAVAILABLE'}]}
  else if(sql.includes('claim_realtime_offer')){if(pending&&!claimed&&!stop){claimed=true;rows=[{claim_id:claimId,model:'model',deadline:new Date(now+30000)}]}}
  else if(sql.includes('select request_id,stop_requested_at'))rows=claimed?[{request_id:'r1',stop_requested_at:null}]:[];
  else if(sql.includes('bind_realtime_call'))rows=[{result:'BOUND'}];
  else if(sql.includes('record_voice_outcome')){accepted=true;rows=[{result:'RECORDED'}]}
  else if(sql.includes('select exists('))rows=[{allowed:!stop&&(sql.includes("j.state='accepted'")?accepted:pending&&!claimed)}];
  else if(sql.includes('stop_voice_request')){stop=true;rows=[{result:'CLOSURE_REQUESTED'}]}
  else if(sql.includes('claim_realtime_closures'))rows=[];
  else if(!['BEGIN','COMMIT','ROLLBACK'].includes(sql))throw Error('Unexpected query');
  return {rows};
 };
 const pool={query,connect:async()=>({query,release(){}})};
 const runtime=createPostgresRuntime({origin,pool,auth,issuer,readSession:async()=>({id:sessionId,userId,revoked,expiresAt:now+300000}),clock:()=>now,enabled,quoteId:()=>'q1',catalog:[{provider:'openai',model:'model',version:'v1',enabled:true,enforceableBound:true,verifiedAt:now-1000,validUntil:now+300000,maxMs:60000,microPerSecond:1000,setupMicro:0}],config:{enabled:true,models:['model']},exchange:async()=>{providerCalls++;return {kind:'accepted',providerSessionId:'rtc_test',answer:{type:'answer',sdp:offer}}},hangup:async()=>({kind:'closed'})});
 return {runtime,calls,revoke:()=>{revoked=true},providerCalls:()=>providerCalls};
}
async function withServer(f,fn){
 const s=f.runtime.server;await new Promise((resolve,reject)=>{s.once('error',reject);s.listen(0,'127.0.0.1',resolve)});
 const send=(route,data)=>new Promise((resolve,reject)=>{
  const raw=JSON.stringify(data);const req=request({hostname:'127.0.0.1',port:s.address().port,path:'/api/vita/voice/'+route,method:'POST',headers:{host:'127.0.0.1:8765',origin,authorization:'Bearer a.b.c','content-type':'application/json','content-length':Buffer.byteLength(raw)}},res=>{let body='';res.on('data',c=>body+=c);res.on('end',()=>resolve({status:res.statusCode,body:JSON.parse(body)}))});req.on('error',reject);req.end(raw)
 });
 try{await fn(send)}finally{await f.runtime.close()}
}
const quote={provider:'openai',model:'model',maxMs:30000};
const start={...quote,requestId:'r1',quoteId:'q1',approvedAmount:30000};
test('composed runtime: quote, durable admission, capture, claim, provider, delivery, stop',async()=>{const f=fixture();await withServer(f,async send=>{
 assert.equal((await send('quote',quote)).body.quote.amount,30000);
 const pending=await send('start',start);assert.equal(pending.status,200);
 assert.equal((await send('capture',{requestId:'r1',deadline:pending.body.deadline})).status,200);
 assert.equal((await send('offer',{requestId:'r1',offer})).status,200);assert.equal(f.providerCalls(),1);
 assert.equal((await send('offer',{requestId:'r1',offer})).status,409);assert.equal(f.providerCalls(),1);
 assert.equal((await send('stop',{requestId:'r1'})).body.state,'closure_requested');
 assert.equal(f.calls.some(x=>x.sql.includes('consume_voice_quote')),true);assert.equal(f.calls.some(x=>x.sql.includes('stop_voice_request')),true);
})});
test('composed runtime: revoked session cannot get a quote or capture',async()=>{const f=fixture();await withServer(f,async send=>{
 await send('quote',quote);const pending=await send('start',start);f.revoke();
 assert.equal((await send('capture',{requestId:'r1',deadline:pending.body.deadline})).status,401);
 assert.equal((await send('quote',quote)).status,401);assert.equal(f.providerCalls(),0);
})});
test('composed runtime: disabled runtime never queries admission or calls provider',async()=>{const f=fixture({enabled:false});await withServer(f,async send=>{assert.equal((await send('quote',quote)).status,503);assert.equal(f.calls.length,0);assert.equal(f.providerCalls(),0)})});
test('composed runtime: overlapping watchdog sweeps denied',async()=>{const f=fixture();const first=f.runtime.sweep();assert.deepEqual(await f.runtime.sweep(),{ok:false,code:'SWEEP_BUSY'});assert.equal((await first).ok,true);assert.equal((await f.runtime.sweep()).ok,true)});
