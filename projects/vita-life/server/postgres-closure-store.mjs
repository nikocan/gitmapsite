// Adapter for a server-owned PostgreSQL pool (pg-compatible query/connect).
// Private schema only. Never construct this pool in a browser or expose it as RPC.
// Auth and offer-claim implementation are separate; this is the closure/outcome store.
const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
const id=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(x);
const call=x=>typeof x==='string'&&/^rtc_[A-Za-z0-9_-]{1,120}$/.test(x);
const scope=x=>uuid(x?.userId)&&uuid(x?.tenantId)&&id(x?.requestId);
const dispatch=x=>scope(x)&&uuid(x.authSessionId)&&uuid(x.claimId);
const reasons=new Set(['deadline','consent_revoked','session_revoked','profile_disabled','user_hangup','exchange_uncertain','delivery_denied','persistence_failed']);
const result=r=>r?.rows?.[0]?.result;
const requireOne=(r)=>r?.rows?.length===1;
function createPostgresClosureStore({pool}={}){
 if(typeof pool?.query!=='function'||typeof pool?.connect!=='function')throw Error('PG_POOL_REQUIRED');
 async function tx(fn){
  const c=await pool.connect();let discard=false;
  try{await c.query('BEGIN');const value=await fn(c);if(value!==true){await c.query('ROLLBACK');return false}await c.query('COMMIT');return true}
  catch{try{await c.query('ROLLBACK')}catch{discard=true}return false}
  finally{c.release(discard)}
 }
 async function claimClosures({limit}={}){
  if(!Number.isInteger(limit)||limit<1||limit>25)throw Error('INVALID_LIMIT');
  const r=await pool.query('select * from vita_private.claim_realtime_closures($1::integer)',[limit]);
  return r.rows.map(x=>({userId:x.user_id,tenantId:x.tenant_id,requestId:x.request_id,provider:'openai',status:'closing',providerSessionId:x.provider_session_id,closureClaimId:x.closure_claim_id,claimExpiresAt:new Date(x.claim_expires_at).getTime(),reason:x.reason}));
 }
 async function finishLease(x){
  if(!scope(x)||!uuid(x.closureClaimId)||!call(x.providerSessionId)||typeof x.closed!=='boolean')return false;
  const r=await pool.query('select vita_private.finish_realtime_closure($1,$2,$3,$4,$5,$6) as result',[x.userId,x.tenantId,x.requestId,x.providerSessionId,x.closureClaimId,x.closed]);
  return result(r)==='RECORDED';
 }
 async function recordExchange(x){
  if(!dispatch(x)||!['accepted','uncertain','not_dispatched'].includes(x.state)||!(x.providerSessionId===null||call(x.providerSessionId))||(x.state==='accepted'&&!x.providerSessionId)||(x.state==='not_dispatched'&&x.providerSessionId))return false;
  return tx(async c=>{
   const j=await c.query('select request_id,stop_requested_at from vita_private.voice_jobs where user_id=$1 and tenant_id=$2 and request_id=$3 and auth_session_id=$4 and claim_id=$5 and state in (\'dispatching\',\'accepted\',\'uncertain\',\'not_dispatched\') for update',[x.userId,x.tenantId,x.requestId,x.authSessionId,x.claimId]);
   if(!requireOne(j))return false;
   if(x.providerSessionId){
    const bind=await c.query('select vita_private.bind_realtime_call($1,$2,$3,$4,$5,$6) as result',[x.userId,x.tenantId,x.requestId,x.claimId,x.providerSessionId,x.state==='uncertain']);
    if(!['BOUND','REPLAY'].includes(result(bind)))return false;
   }
   if(x.providerSessionId){
    if(j.rows?.[0]?.stop_requested_at){
     const queued=await c.query('select vita_private.request_realtime_closure($1,$2,$3,$4,$5) as result',[x.userId,x.tenantId,x.requestId,x.providerSessionId,'user_hangup']);
     if(!['REQUESTED','REPLAY'].includes(result(queued)))return false;
    }
   }
   const r=await c.query('select vita_private.record_voice_outcome($1,$2,$3,$4,$5,$6) as result',[x.userId,x.tenantId,x.requestId,x.claimId,x.state,x.providerSessionId||x.state]);
   return ['RECORDED','REPLAY'].includes(result(r));
  });
 }
 async function requestClosure(x){
  if(!dispatch(x)||!call(x.providerSessionId)||!reasons.has(x.reason))return false;
  const r=await pool.query(`select vita_private.request_realtime_closure(j.user_id,j.tenant_id,j.request_id,$6,$7) as result
   from vita_private.voice_jobs j where j.user_id=$1 and j.tenant_id=$2 and j.request_id=$3 and j.auth_session_id=$4 and j.claim_id=$5`,[x.userId,x.tenantId,x.requestId,x.authSessionId,x.claimId,x.providerSessionId,x.reason]);
  return ['REQUESTED','REPLAY'].includes(result(r));
 }
 // Supervisor's immediate hangup is distinct from the watchdog lease. A known
 // confirmed hangup can mark the matching queued call closed. No funds released.
 async function finishEmergency(x){
  if(!dispatch(x)||!call(x.providerSessionId)||typeof x.closed!=='boolean')return false;
  if(!x.closed)return requestClosure({...x,reason:'exchange_uncertain'});
  const r=await pool.query(`update vita_private.realtime_calls c set state='closed',closed_at=clock_timestamp(),reason=coalesce(c.reason,'exchange_uncertain'),closure_claim_id=null,claim_expires_at=null
   from vita_private.voice_jobs j where c.user_id=j.user_id and c.tenant_id=j.tenant_id and c.request_id=j.request_id
   and j.user_id=$1 and j.tenant_id=$2 and j.request_id=$3 and j.auth_session_id=$4 and j.claim_id=$5 and c.provider_session_id=$6 and c.state in ('open','pending','closing','unconfirmed','closed') returning c.request_id`,[x.userId,x.tenantId,x.requestId,x.authSessionId,x.claimId,x.providerSessionId]);
  return requireOne(r);
 }
 async function requestStop(x){
  if(!scope(x)||!uuid(x.authSessionId))return false;
  const r=await pool.query('select vita_private.stop_voice_request($1,$2,$3,$4) as result',[x.userId,x.tenantId,x.requestId,x.authSessionId]);
  return ['CANCELLED_BEFORE_DISPATCH','CLOSURE_REQUESTED','STOP_RECORDED'].includes(result(r));
 }
 return {watchdog:{claimClosures,recordClosure:finishLease},supervisor:{recordExchange,requestClosure,recordClosure:finishEmergency},requestStop};
}
export {createPostgresClosureStore};
