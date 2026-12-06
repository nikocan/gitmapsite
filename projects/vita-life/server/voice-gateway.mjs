import {authorize} from './access-policy.mjs';
import {transition} from './budget-core.mjs';
import {createVoiceSession} from './voice-session.mjs';
// Server-side admission transaction. No provider call happens in this function.
// Store contract: transaction is atomic, row-locked, and rolls back on exception.
// Context, quote and ledger are trusted server data, never client assertions.
const id=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(x)&&!['__proto__','constructor','prototype'].includes(x);
const positive=x=>Number.isSafeInteger(x)&&x>0;
const fail=code=>({ok:false,code});
async function prepareVoiceStart({request,identity,store,clock=Date.now}={}){
 if(!request||![request.requestId,request.quoteId,request.provider,request.model].every(id)||!positive(request.approvedAmount)||!Number.isSafeInteger(request.maxMs)||request.maxMs<1000||request.maxMs>3600000)return fail('INVALID_REQUEST');
 if(!identity?.ok||!id(identity.sessionId)||!id(identity.session?.userId)||!id(identity.session?.tenantId)||!positive(identity.session?.expiresAt))return fail('UNAUTHENTICATED');
 if(typeof store?.transaction!=='function')return fail('START_UNAVAILABLE');
 const scope={userId:identity.session.userId,tenantId:identity.session.tenantId};
 try{
  return await store.transaction(async tx=>{
   const ctx=await tx.loadContext({...scope,sessionId:identity.sessionId});
   const now=clock();
   if(!positive(now)||!ctx||ctx.sessionId!==identity.sessionId||ctx.session?.userId!==scope.userId||ctx.session?.tenantId!==scope.tenantId||identity.session.expiresAt<=now)return fail('UNAUTHENTICATED');
   const access=authorize({action:'voice.start',session:ctx.session,profile:ctx.profile,grants:ctx.grants,now});
   if(!access.ok)return access;
   const q=await tx.loadQuote({...scope,quoteId:request.quoteId});
   if(!q||q.userId!==scope.userId||q.tenantId!==scope.tenantId||q.quoteId!==request.quoteId||q.provider!==request.provider||q.model!==request.model||q.enabled!==true||q.amount!==request.approvedAmount||!positive(q.amount)||q.maxMs!==request.maxMs||!positive(q.expiresAt)||q.expiresAt<=now||typeof q.period!=='string'||!/^\d{4}-(0[1-9]|1[0-2])$/.test(q.period))return fail('QUOTE_UNAVAILABLE');
   const grant=ctx.grants.find(g=>g.scope==='microphone.live'&&g.userId===scope.userId&&g.tenantId===scope.tenantId);
   const deadline=now+request.maxMs;
   if(!Number.isSafeInteger(deadline)||deadline>Math.min(ctx.session.expiresAt,identity.session.expiresAt,grant.expiresAt))return fail('SESSION_DURATION_EXCEEDS_PERMISSION');
   // Request ID is unique across periods for this user and tenant.
   if(await tx.findStart({...scope,requestId:request.requestId}))return fail('ALREADY_RESERVED');
   const ledger=await tx.loadLedger({...scope,period:q.period});
   if(!ledger)return fail('BUDGET_UNAVAILABLE');
   const reserve=transition(ledger,{...scope,period:q.period,requestId:request.requestId,type:'reserve',amount:q.amount,provider:q.provider,model:q.model,quoteId:q.quoteId});
   if(!reserve.ok)return reserve;
   if(reserve.replayed)return fail('ALREADY_RESERVED');
   const session=createVoiceSession({id:request.requestId,...scope,reservationId:request.requestId,now,maxMs:request.maxMs});
   const job={...scope,requestId:request.requestId,sessionId:session.id,provider:q.provider,model:q.model,quoteId:q.quoteId,period:q.period,amount:q.amount,deadline:session.deadline,status:'pending'};
   // The store must persist ledger, session and outbox together, enforce unique keys,
   // and recheck current authorization under lock before committing.
   const saved=await tx.saveStart({expectedRevision:ledger.revision,ledger:reserve.ledger,session,job,authSessionId:identity.sessionId});
   if(saved!==true)throw Error('ATOMIC_WRITE_FAILED');
   return {ok:true,sessionId:session.id,state:'pending',deadline:session.deadline,budget:reserve.summary};
  });
 }catch{return fail('START_UNAVAILABLE')}
}
export {prepareVoiceStart};
