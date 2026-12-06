// Server-only orchestration. Requires a durable, atomic store and verified identity.
// No public route, background scheduler or provider activation in this module.
import {exchangeRealtime} from './openai-realtime.mjs';
const id=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(x);
const call=x=>typeof x==='string'&&/^rtc_[A-Za-z0-9_-]{1,120}$/.test(x);
const fail=code=>({ok:false,code});
async function hangupRealtime({providerSessionId,config,fetcher=fetch,timeoutSignal=ms=>AbortSignal.timeout(ms)}={}){
 if(!call(providerSessionId)||typeof config?.apiKey!=='string'||!config.apiKey.trim())return {kind:'unconfirmed'};
 // Emergency closure must work even if new provider starts are disabled.
 try{
  const response=await fetcher('https://api.openai.com/v1/realtime/calls/'+providerSessionId+'/hangup',{method:'POST',headers:{Authorization:'Bearer '+config.apiKey},redirect:'error',signal:timeoutSignal(10000)});
  try{await response.body?.cancel()}catch{}
  return {kind:response.ok?'closed':'unconfirmed'};
 }catch{return {kind:'unconfirmed'}}
}
async function openRealtime({scope,requestId,offer,store,config,exchange=exchangeRealtime,hangup=hangupRealtime,clock=Date.now}={}){
 if(!id(scope?.userId)||!id(scope?.tenantId)||!id(scope?.authSessionId)||!id(requestId)||typeof offer!=='string'||offer.length>262144)return fail('INVALID_REQUEST');
 if(config?.enabled!==true)return fail('PROVIDER_DISABLED');
 if(!['claimOffer','recordExchange','authorizeDelivery','requestClosure','recordClosure'].every(k=>typeof store?.[k]==='function'))return fail('STORE_UNAVAILABLE');
 let result;
 try{result=await store.claimOffer({...scope,requestId,offer,now:clock()})}catch{return fail('CLAIM_UNAVAILABLE')}
 const j=result?.job,c=result?.claimId;
 if(!result?.ok||!id(c)||!j||j.userId!==scope.userId||j.tenantId!==scope.tenantId||j.authSessionId!==scope.authSessionId||j.requestId!==requestId||j.provider!=='openai'||j.status!=='dispatching'||!id(j.model)||!Number.isSafeInteger(j.deadline))return fail('NOT_CLAIMED');
 const key={...scope,requestId,claimId:c};
 let outcome;
 try{outcome=await exchange({claim:{...j,claimId:c},offer,config,clock})}catch{outcome={kind:'uncertain'}}
 const providerSessionId=call(outcome?.providerSessionId)?outcome.providerSessionId:null;
 const accepted=outcome?.kind==='accepted'&&providerSessionId&&outcome.answer?.type==='answer'&&typeof outcome.answer.sdp==='string'&&outcome.answer.sdp.length<=262144;
 const state=accepted?'accepted':outcome?.kind==='not_dispatched'?'not_dispatched':'uncertain';
 // Never store raw SDP or credentials. Record call identity even on uncertainty.
 let saved=false;
 try{saved=await store.recordExchange({...key,state,providerSessionId})===true}catch{}
 async function closeKnown(reason){
  if(!providerSessionId)return;
  try{await store.requestClosure({...key,providerSessionId,reason})}catch{}
  let closed=false;try{closed=(await hangup({providerSessionId,config})).kind==='closed'}catch{}
  try{await store.recordClosure({...key,providerSessionId,closed})}catch{}
 }
 if(!saved){await closeKnown('persistence_failed');return fail('RECONCILIATION_REQUIRED')}
 if(!accepted){await closeKnown('exchange_uncertain');return fail(state==='not_dispatched'?'NOT_DISPATCHED':'RECONCILIATION_REQUIRED')}
 // Fresh delivery check is separate from the claim. A durable deadline sweep is mandatory.
 let allowed=false;
 try{allowed=clock()<j.deadline&&await store.authorizeDelivery({...key,providerSessionId,now:clock()})===true}catch{}
 if(!allowed||clock()>=j.deadline){await closeKnown('delivery_denied');return fail('DELIVERY_DENIED')}
 return {ok:true,sessionId:requestId,deadline:j.deadline,answer:outcome.answer};
}
export {hangupRealtime,openRealtime};
