// Local-only HTTP composition point. Production launch is deliberately disabled.
// Trusted dependencies are injected by an operator, never taken from requests.
import {createServer} from 'node:http';
import {randomUUID} from 'node:crypto';
import {authenticate} from './auth-gateway.mjs';
import {makeQuote} from './quote-catalog.mjs';
import {prepareVoiceStart} from './voice-gateway.mjs';
import {openRealtime} from './realtime-supervisor.mjs';
const PREFIX='/api/vita/voice/';
const fields={quote:['provider','model','maxMs'],start:['requestId','quoteId','provider','model','approvedAmount','maxMs'],capture:['requestId','deadline'],offer:['requestId','offer'],stop:['requestId']};
const id=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(x)&&!['__proto__','constructor','prototype'].includes(x);
const error=(code)=>({ok:false,code});
function json(res,status,data){
 res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'"});
 res.end(JSON.stringify(data));
}
async function body(req){
 const chunks=[];let bytes=0;
 for await(const part of req){bytes+=part.length;if(bytes>524288)throw Error('BODY_LIMIT');chunks.push(part)}
 const data=JSON.parse(Buffer.concat(chunks).toString('utf8'));
 if(!data||typeof data!=='object'||Array.isArray(data))throw Error('INVALID_BODY');
 return data;
}
function createVitaRuntime({origin,enabled=false,auth,issuer,readContext,store,catalog=[],config={},clock=Date.now,exchange,hangup,quoteId=randomUUID}={}){
 // This listener is intended for isolated loopback integration only.
 if(typeof origin!=='string'||!/^http:\/\/127\.0\.0\.1:[1-9][0-9]{0,4}$/.test(origin)||Number(origin.split(':').at(-1))>65535)throw Error('LOCAL_ORIGIN_REQUIRED');
 const host=new URL(origin).host;
 const server=createServer(async(req,res)=>{
  try{
   if(req.headers.host!==host||req.headers['sec-fetch-site']==='cross-site'||(req.headers.origin&&req.headers.origin!==origin)){json(res,403,error('ORIGIN_DENIED'));return}
   if(req.method==='GET'&&req.url===PREFIX+'status'){json(res,200,{ok:true,mode:'local_integration',enabled:enabled===true&&config.enabled===true});return}
   const route=typeof req.url==='string'&&req.url.startsWith(PREFIX)?req.url.slice(PREFIX.length):'';
   if(req.method!=='POST'||!Object.hasOwn(fields,route)){json(res,404,error('NOT_FOUND'));return}
   if(req.headers.origin!==origin){json(res,403,error('ORIGIN_DENIED'));return}
   if(!/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(req.headers['content-type']||'')){json(res,415,error('JSON_REQUIRED'));return}
   if(route!=='stop'&&(enabled!==true||config.enabled!==true)){json(res,503,error('RUNTIME_DISABLED'));return}
   const identity=await authenticate({authorization:req.headers.authorization,auth,issuer,readContext,clock});
   if(!identity.ok){json(res,401,error('UNAUTHENTICATED'));return}
   if(route!=='stop'&&!identity.profile.adultEligible){json(res,403,error('AGE_REQUIRED'));return}
   let data;try{data=await body(req)}catch{if(!res.destroyed)json(res,400,error('INVALID_BODY'));return}
   const expected=fields[route];
   if(Object.keys(data).length!==expected.length||!expected.every(k=>Object.hasOwn(data,k))){json(res,400,error('INVALID_REQUEST'));return}
   const scope={userId:identity.session.userId,tenantId:identity.session.tenantId,authSessionId:identity.sessionId};
   let result;
   if(route==='quote'){
    if(data.provider!=='openai'||!Array.isArray(config.models)||!config.models.includes(data.model)){json(res,400,error('MODEL_UNAVAILABLE'));return}
    result=makeQuote({identity,request:data,catalog,now:clock(),quoteId:quoteId()});
    if(result.ok){
     const q=result.quote;
     if(await store?.saveQuote?.({...scope,quote:q})!==true){json(res,503,error('QUOTE_UNAVAILABLE'));return}
     result={ok:true,quote:{quoteId:q.quoteId,provider:q.provider,model:q.model,amount:q.amount,maxMs:q.maxMs,expiresAt:q.expiresAt,currency:'USD',unit:'micro'}};
    }
   }else if(route==='start'){
    if(data.provider!=='openai'||!Array.isArray(config.models)||!config.models.includes(data.model)){json(res,400,error('MODEL_UNAVAILABLE'));return}
    result=typeof store?.admitVoice==='function'?await store.admitVoice({identity,request:data}):await prepareVoiceStart({request:data,identity,store,clock});
    }else if(route==='capture'){
    const now=clock();
    if(!id(data.requestId)||!Number.isSafeInteger(data.deadline)||data.deadline<=now||data.deadline>Math.min(now+3600000,identity.session.expiresAt)){json(res,400,error('INVALID_REQUEST'));return}
    // Fresh, trusted store authorization; pending job, exact deadline, reservation,
    // current consent/session/profile must be checked together by the store.
    const grant=await store?.authorizeCapture?.({...scope,requestId:data.requestId,deadline:data.deadline,now});
    if(grant!==true||clock()>=data.deadline){json(res,403,error('CAPTURE_DENIED'));return}
    result={ok:true,sessionId:data.requestId,deadline:data.deadline,iceServers:[]};
   }else if(route==='offer'){
    if(!id(data.requestId)||typeof data.offer!=='string'||data.offer.length>262144){json(res,400,error('INVALID_REQUEST'));return}
    result=await openRealtime({scope,requestId:data.requestId,offer:data.offer,store,config,clock,exchange,hangup});
   }else{
    if(!id(data.requestId)){json(res,400,error('INVALID_REQUEST'));return}
    // Trusted store resolves the provider call ID; no arbitrary client hangup target.
    const queued=await store?.requestStop?.({...scope,requestId:data.requestId,now:clock()});
    result=queued===true?{ok:true,state:'closure_requested'}:error('STOP_UNAVAILABLE');
   }
   // Project response fields: never echo identity, catalog secrets or arbitrary errors.
   if(!result?.ok){json(res,409,error(typeof result?.code==='string'&&/^[A-Z_]{1,64}$/.test(result.code)?result.code:'UNAVAILABLE'));return}
   if(route==='start')result={ok:true,state:'pending',sessionId:result.sessionId,deadline:result.deadline};
   json(res,200,result);
  }catch{if(!res.headersSent&&!res.destroyed)json(res,503,error('RUNTIME_UNAVAILABLE'));else res.destroy()}
 });
 server.requestTimeout=15000;server.headersTimeout=10000;server.maxHeadersCount=40;
 return server;
}
export {createVitaRuntime};
