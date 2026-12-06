// Server-only dispatch orchestration; no provider URLs or credentials.
// The store must atomically claim a pending job, recheck fresh authorization and
// reservation, and durably mark dispatch in progress before any external call.
// Never reclaim an ambiguous dispatch automatically. Reconciliation is separate.
const id=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(x)&&!['constructor','prototype','__proto__'].includes(x);
const fail=code=>({ok:false,code});
async function dispatchVoice({scope,requestId,store,providers,clock=Date.now}={}){
 if(!id(scope?.userId)||!id(scope?.tenantId)||!id(requestId))return fail('INVALID_REQUEST');
 if(typeof store?.claim!=='function'||typeof store?.markOutcome!=='function'||!(providers instanceof Map))return fail('DISPATCH_UNAVAILABLE');
 let claim;
 try{claim=await store.claim({userId:scope.userId,tenantId:scope.tenantId,requestId,now:clock()})}catch{return fail('CLAIM_UNAVAILABLE')}
 if(!claim?.ok)return fail('NOT_CLAIMED');
 const job=claim.job,claimId=claim.claimId;
 if(!id(claimId)||!job||job.userId!==scope.userId||job.tenantId!==scope.tenantId||job.requestId!==requestId||job.status!=='dispatching'||!id(job.provider)||!id(job.model)||!id(job.sessionId)||!Number.isSafeInteger(job.deadline))return fail('INVALID_CLAIM');
 const record=async outcome=>{
  try{return await store.markOutcome({userId:scope.userId,tenantId:scope.tenantId,requestId,claimId,outcome})===true}catch{return false}
 };
 const noDispatch=async code=>(await record({kind:'not_dispatched',reason:code}))?fail(code):fail('RECONCILIATION_REQUIRED');
 const now=clock();
 if(!Number.isSafeInteger(now)||now>=job.deadline)return noDispatch('DEADLINE_EXPIRED');
 const adapter=providers.get(job.provider);
 if(typeof adapter?.start!=='function'||adapter.enabled!==true||!Array.isArray(adapter.models)||!adapter.models.includes(job.model))return noDispatch('PROVIDER_UNAVAILABLE');
 // Stable scoped idempotency key. Provider-specific adapter must map it safely.
 // Do not silently retry or switch provider/model, even after a network failure.
 const dispatchKey=[scope.tenantId,scope.userId,requestId].join(':');
 let result;
 try{
  result=await adapter.start({sessionId:job.sessionId,model:job.model,deadline:job.deadline,idempotencyKey:dispatchKey});
 }catch{
  await record({kind:'uncertain',reason:'PROVIDER_ERROR'});
  return fail('RECONCILIATION_REQUIRED');
 }
 // No raw provider responses, secrets, audio or arbitrary error messages persisted here.
 if(result?.kind==='accepted'&&id(result.providerSessionId)){
  if(!await record({kind:'accepted',providerSessionId:result.providerSessionId}))return fail('RECONCILIATION_REQUIRED');
  return {ok:true,state:'accepted',sessionId:job.sessionId};
 }
 if(result?.kind==='rejected_no_charge'&&id(result.evidenceId)){
  if(!await record({kind:'rejected_no_charge',evidenceId:result.evidenceId}))return fail('RECONCILIATION_REQUIRED');
  return fail('PROVIDER_REJECTED');
 }
 await record({kind:'uncertain',reason:'UNVERIFIED_RESULT'});
 return fail('RECONCILIATION_REQUIRED');
}
export {dispatchVoice};
