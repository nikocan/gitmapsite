// Server-only bounded sweep, with no scheduler or database implementation.
// Store claims must be durable, atomically scoped, and recoverable after process
// failure. Never release a budget reservation based on hangup alone.
import {hangupRealtime} from './realtime-supervisor.mjs';
const id=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(x);
const call=x=>typeof x==='string'&&/^rtc_[A-Za-z0-9_-]{1,120}$/.test(x);
const reasons=new Set(['deadline','consent_revoked','session_revoked','profile_disabled','user_hangup','exchange_uncertain','delivery_denied','persistence_failed']);
const MAX_BATCH=25;
async function sweepRealtime({store,config,hangup=hangupRealtime,clock=Date.now,limit=10}={}){
 if(!['claimClosures','recordClosure'].every(k=>typeof store?.[k]==='function')||!Number.isInteger(limit)||limit<1||limit>MAX_BATCH)return {ok:false,code:'INVALID_SWEEP'};
 const now=clock();if(!Number.isSafeInteger(now)||now<=0)return {ok:false,code:'INVALID_TIME'};
 let jobs;
 try{jobs=await store.claimClosures({now,limit})}catch{return {ok:false,code:'STORE_UNAVAILABLE'}}
 if(!Array.isArray(jobs)||jobs.length>limit)return {ok:false,code:'INVALID_BATCH'};
 const summary={claimed:jobs.length,confirmed:0,unconfirmed:0,invalid:0,recordFailures:0};
 // Reject the entire batch if any provider ID is duplicated: ambiguous ownership.
 const counts=new Map();for(const j of jobs)if(call(j?.providerSessionId))counts.set(j.providerSessionId,(counts.get(j.providerSessionId)||0)+1);
 for(const j of jobs){
  if(!j||![j.userId,j.tenantId,j.requestId,j.closureClaimId].every(id)||j.provider!=='openai'||j.status!=='closing'||!call(j.providerSessionId)||counts.get(j.providerSessionId)!==1||!reasons.has(j.reason)||!Number.isSafeInteger(j.claimExpiresAt)||j.claimExpiresAt<=clock()){summary.invalid++;continue}
  // These candidates must already be authorized by the trusted store's decision.
  // No user-provided call ID, no arbitrary endpoint, no retry inside this sweep.
  let closed=false;
  try{closed=(await hangup({providerSessionId:j.providerSessionId,config})).kind==='closed'}catch{}
  if(closed)summary.confirmed++;else summary.unconfirmed++;
  try{if(await store.recordClosure({userId:j.userId,tenantId:j.tenantId,requestId:j.requestId,closureClaimId:j.closureClaimId,providerSessionId:j.providerSessionId,closed,observedAt:clock()})!==true)summary.recordFailures++}catch{summary.recordFailures++}
 }
 return {ok:summary.invalid===0&&summary.unconfirmed===0&&summary.recordFailures===0,summary};
}
export {sweepRealtime};
