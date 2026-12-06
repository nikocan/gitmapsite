// Client-side quote and explicit approval lifecycle. No credentials, microphone,
// or network access until a trusted application adapter is installed.
// A failed/ambiguous reservation must be reconciled before another start.
const fail=code=>({ok:false,code});
const id=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(x);
function createCallControls({api,transport,makeRequestId,clock=Date.now,onChange=()=>{}}={}){
 if(!['quote','start','stop'].every(k=>typeof api?.[k]==='function')||!['start','stop'].every(k=>typeof transport?.[k]==='function')||typeof makeRequestId!=='function')throw Error('INVALID_CALL_CONTROLS');
 let generation=0,quote=null,requestId=null,phase='idle',deadline=null;
 const change=(p)=>{phase=p;try{onChange({phase,quote,requestId,deadline})}catch{}};
 async function requestQuote({provider,model,maxMs}={}){
  if(!['idle','quoted'].includes(phase))return fail('BUSY');
  if(!id(provider)||!id(model)||!Number.isSafeInteger(maxMs)||maxMs<1000||maxMs>3600000)return fail('INVALID_REQUEST');
  const g=++generation;quote=null;change('quoting');
  try{
   const r=await api.quote({provider,model,maxMs});if(g!==generation)return fail('CANCELLED');
   const q=r?.quote;if(!r?.ok||!id(q?.quoteId)||q.provider!==provider||q.model!==model||q.maxMs!==maxMs||!Number.isSafeInteger(q.amount)||q.amount<=0||q.currency!=='USD'||q.unit!=='micro'||!Number.isSafeInteger(q.expiresAt)||q.expiresAt<=clock()){change('idle');return fail('QUOTE_UNAVAILABLE')}
   quote=Object.freeze({quoteId:q.quoteId,provider,model,maxMs,amount:q.amount,expiresAt:q.expiresAt});change('quoted');return {ok:true,quote};
  }catch{if(g===generation)change('idle');return fail('QUOTE_UNAVAILABLE')}
 }
 async function approve({quoteId,approvedAmount,consent}={}){
  if(phase!=='quoted'||!quote||quote.quoteId!==quoteId||quote.amount!==approvedAmount||consent!==true)return fail('APPROVAL_REQUIRED');
  if(clock()>=quote.expiresAt){quote=null;change('idle');return fail('QUOTE_EXPIRED')}
  const g=++generation,q=quote;requestId=makeRequestId();if(!id(requestId)){requestId=null;change('idle');return fail('INVALID_REQUEST_ID')}
  const rid=requestId;change('reserving');
  try{
   const r=await api.start({requestId:rid,quoteId:q.quoteId,provider:q.provider,model:q.model,approvedAmount:q.amount,maxMs:q.maxMs});
   if(g!==generation){try{await api.stop({requestId:rid})}catch{}return fail('CANCELLED')}
   if(!r?.ok||r.sessionId!==rid||r.state!=='pending'||!Number.isSafeInteger(r.deadline)||r.deadline<=clock()||r.deadline>clock()+q.maxMs){change('reconciliation');return fail('START_UNCONFIRMED')}
   deadline=r.deadline;change('connecting');
   const connected=await transport.start({sessionId:rid,deadline});
   if(g!==generation)return fail('CANCELLED');
   if(!connected?.ok||connected.sessionId!==rid){await stop();return fail('CONNECTION_FAILED')}
   if(clock()>=deadline){await stop();return fail('DEADLINE_EXPIRED')}
   change('active');return {ok:true,sessionId:rid,deadline};
  }catch{if(g===generation){try{transport.stop()}catch{}try{await api.stop({requestId:rid})}catch{}if(g===generation)change('reconciliation')}return fail('START_UNCONFIRMED')}
 }
 async function stop(){
  const rid=requestId,g=++generation;try{transport.stop()}catch{}
  quote=null;deadline=null;
  if(!rid){change('idle');return {ok:true,state:'idle'}}
  change('stopping');
  try{const r=await api.stop({requestId:rid});if(g!==generation)return fail('CANCELLED');if(r?.ok&&r.state==='closure_requested'){change('closure_requested');return {ok:true,state:'closure_requested'}}}catch{}
  if(g===generation)change('reconciliation');return fail('CLOSURE_UNCONFIRMED');
 }
 return {requestQuote,approve,stop,status:()=>({phase,quote,requestId,deadline})};
}
export {createCallControls};
