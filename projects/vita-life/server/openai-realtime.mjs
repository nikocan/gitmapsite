// Server-only OpenAI Realtime SDP exchange. No route or runtime activation.
// Call only after a durable claim and fresh authorization, consent, quote and budget checks.
// No automatic retry. Any ambiguous result must retain the reservation.
const ENDPOINT='https://api.openai.com/v1/realtime/calls';
const MAX_SDP=262144;
const safe=x=>typeof x==='string'&&/^[A-Za-z0-9_.-]{1,128}$/.test(x);
const sdp=x=>typeof x==='string'&&x.length<=MAX_SDP&&/^v=0\r?\n/.test(x)&&/^m=audio /m.test(x)&&!/^m=video /m.test(x)&&!x.includes('\0');
function callId(location){
 if(typeof location!=='string')return null;
 return location.match(/^(?:https:\/\/api\.openai\.com)?\/v1\/realtime\/calls\/(rtc_[A-Za-z0-9_-]{1,120})$/)?.[1]||null;
}
async function readAnswer(response){
 const reader=response.body?.getReader();if(!reader)throw Error('NO_BODY');
 let size=0;const decoder=new TextDecoder();let value='';
 try{
  for(;;){const chunk=await reader.read();if(chunk.done)break;size+=chunk.value.byteLength;if(size>MAX_SDP)throw Error('ANSWER_TOO_LARGE');value+=decoder.decode(chunk.value,{stream:true})}
  value+=decoder.decode();return value;
 }finally{try{await reader.cancel()}catch{}reader.releaseLock()}
}
async function exchangeRealtime({claim,offer,config,fetcher=fetch,clock=Date.now,timeoutSignal=ms=>AbortSignal.timeout(ms)}={}){
 const deny=reason=>({kind:'not_dispatched',reason});
 const uncertain=(reason,providerSessionId)=>({kind:'uncertain',reason,...(providerSessionId?{providerSessionId}:{})});
 if(config?.enabled!==true||typeof config.apiKey!=='string'||!config.apiKey.trim()||!Array.isArray(config.models))return deny('PROVIDER_DISABLED');
 if(!claim||claim.status!=='dispatching'||claim.provider!=='openai'||!safe(claim.claimId)||!safe(claim.model)||!config.models.includes(claim.model)||!Number.isSafeInteger(claim.deadline)||!sdp(offer))return deny('INVALID_CLAIM_OR_OFFER');
 const remaining=claim.deadline-clock();if(!Number.isFinite(remaining)||remaining<1000)return deny('DEADLINE_EXPIRED');
 // Server-owned model and instructions only. Browser cannot supply session config.
 const form=new FormData();form.set('sdp',offer);form.set('session',JSON.stringify({type:'realtime',model:claim.model,instructions:'You are VITA, a fictional AI companion. Speak Turkish. Be clear that you are AI. Respect autonomy and privacy. Do not diagnose or take external actions.'}));
 let providerSessionId=null;
 try{
  const response=await fetcher(ENDPOINT,{method:'POST',headers:{Authorization:'Bearer '+config.apiKey},body:form,redirect:'error',signal:timeoutSignal(Math.min(15000,remaining))});
  providerSessionId=callId(response.headers.get('Location'));
  if(!response.ok||!providerSessionId){try{await response.body?.cancel()}catch{}return uncertain('UPSTREAM_UNVERIFIED',providerSessionId)}
  const answer=await readAnswer(response);
  if(!sdp(answer)||clock()>=claim.deadline)return uncertain('ANSWER_UNUSABLE',providerSessionId);
  return {kind:'accepted',providerSessionId,answer:{type:'answer',sdp:answer}};
 }catch{return uncertain('UPSTREAM_UNCERTAIN',providerSessionId)}
}
export {exchangeRealtime,callId};
