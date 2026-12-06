// Same-origin client for the local VITA runtime. Never reads or persists tokens.
// A trusted auth adapter supplies a current access token for each request.
// No provider API keys, automatic retries, or browser-controlled upstream URLs.
const PREFIX='/api/vita/voice/';
const id=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(x);
const fail=code=>({ok:false,code});
function createVoiceApi({getAccessToken,fetcher=fetch,origin=globalThis.location?.origin,timeoutMs=20000,setTimer=setTimeout,clearTimer=clearTimeout}={}){
 if(typeof getAccessToken!=='function'||typeof fetcher!=='function'||typeof origin!=='string'||!/^http:\/\/127\.0\.0\.1:[1-9][0-9]{0,4}$/.test(origin)||Number(origin.split(':').at(-1))>65535||!Number.isInteger(timeoutMs)||timeoutMs<1000||timeoutMs>30000)throw Error('LOCAL_VOICE_API_REQUIRED');
 async function send(route,data,signal){
  const controller=new AbortController();
  const abort=()=>controller.abort();
  if(signal?.aborted)return fail('CANCELLED');
  signal?.addEventListener('abort',abort,{once:true});
  const timer=setTimer(abort,timeoutMs);
  try{
   const token=await getAccessToken();
   if(controller.signal.aborted)return fail('CANCELLED');
   if(typeof token!=='string'||token.length>8192||!/^[-_A-Za-z0-9]+\.[-_A-Za-z0-9]+\.[-_A-Za-z0-9]+$/.test(token))return fail('UNAUTHENTICATED');
   const response=await fetcher(origin+PREFIX+route,{method:'POST',mode:'same-origin',credentials:'omit',redirect:'error',cache:'no-store',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(data),signal:controller.signal});
   if(controller.signal.aborted)return fail('CANCELLED');
   if(!/^application\/json(?:;|$)/i.test(response.headers.get('content-type')||''))return fail('INVALID_RESPONSE');
   const reader=response.body?.getReader();if(!reader)return fail('INVALID_RESPONSE');
   let bytes=0,raw='';const decoder=new TextDecoder();
   try{for(;;){const chunk=await reader.read();if(chunk.done)break;bytes+=chunk.value.byteLength;if(bytes>524288)return fail('INVALID_RESPONSE');raw+=decoder.decode(chunk.value,{stream:true})}raw+=decoder.decode()}finally{try{await reader.cancel()}catch{}reader.releaseLock()}
   if(controller.signal.aborted)return fail('CANCELLED');
   const result=JSON.parse(raw);
   if(!response.ok||result?.ok!==true)return fail(typeof result?.code==='string'&&/^[A-Z_]{1,64}$/.test(result.code)?result.code:'REQUEST_FAILED');
   return result;
  }catch{return fail(controller.signal.aborted?'CANCELLED':'REQUEST_UNCONFIRMED')}
  finally{clearTimer(timer);signal?.removeEventListener('abort',abort)}
 }
 async function quote({provider,model,maxMs}={}){
  if(provider!=='openai'||!id(model)||!Number.isSafeInteger(maxMs)||maxMs<1000||maxMs>3600000)return fail('INVALID_REQUEST');
  const r=await send('quote',{provider,model,maxMs});if(!r.ok)return r;
  const q=r.quote;
  if(!id(q?.quoteId)||q.provider!==provider||q.model!==model||q.maxMs!==maxMs||!Number.isSafeInteger(q.amount)||q.amount<=0||!Number.isSafeInteger(q.expiresAt)||q.currency!=='USD'||q.unit!=='micro')return fail('INVALID_RESPONSE');
  return {ok:true,quote:{quoteId:q.quoteId,provider,model,maxMs,amount:q.amount,expiresAt:q.expiresAt,currency:'USD',unit:'micro'}};
 }
 async function start({requestId,quoteId,provider,model,approvedAmount,maxMs}={}){
  if(!id(requestId)||!id(quoteId)||provider!=='openai'||!id(model)||!Number.isSafeInteger(approvedAmount)||approvedAmount<=0||!Number.isSafeInteger(maxMs)||maxMs<1000||maxMs>3600000)return fail('INVALID_REQUEST');
  const r=await send('start',{requestId,quoteId,provider,model,approvedAmount,maxMs});
  if(!r.ok)return r;
  return r.sessionId===requestId&&r.state==='pending'&&Number.isSafeInteger(r.deadline)?{ok:true,sessionId:r.sessionId,state:r.state,deadline:r.deadline}:fail('INVALID_RESPONSE');
 }
 async function authorizeCapture({sessionId,deadline,signal}={}){
  if(!id(sessionId)||!Number.isSafeInteger(deadline))return fail('INVALID_REQUEST');
  const r=await send('capture',{requestId:sessionId,deadline},signal);
  if(!r.ok)return r;
  // No unverified TURN credentials/URLs in this local prototype.
  return r.sessionId===sessionId&&r.deadline===deadline&&Array.isArray(r.iceServers)&&r.iceServers.length===0?{ok:true,sessionId,deadline,iceServers:[]}:fail('INVALID_RESPONSE');
 }
 async function exchangeOffer({sessionId,offer,signal}={}){
  if(!id(sessionId)||typeof offer!=='string'||offer.length>262144||!/^v=0\r?\n/.test(offer)||!/^m=audio /m.test(offer)||/^m=video /m.test(offer))throw Error('INVALID_OFFER');
  const r=await send('offer',{requestId:sessionId,offer},signal);
  if(!r.ok||r.sessionId!==sessionId||r.answer?.type!=='answer'||typeof r.answer.sdp!=='string'||r.answer.sdp.length>262144||!/^v=0\r?\n/.test(r.answer.sdp)||!/^m=audio /m.test(r.answer.sdp)||/^m=video /m.test(r.answer.sdp))throw Error('OFFER_UNCONFIRMED');
  return {type:'answer',sdp:r.answer.sdp};
 }
 async function stop({requestId}={}){
  if(!id(requestId))return fail('INVALID_REQUEST');
  const r=await send('stop',{requestId});
  return !r.ok?r:r.state==='closure_requested'?{ok:true,state:r.state}:fail('INVALID_RESPONSE');
 }
 return {quote,start,authorizeCapture,exchangeOffer,stop};
}
export {createVoiceApi};
