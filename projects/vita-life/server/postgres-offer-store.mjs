// Private, server-owned PostgreSQL adapter. readSession must verify a current
// actual Auth session, not simply trust a JWT or the request's session ID.
import {createHash} from 'node:crypto';
const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
const id=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(x);
const scope=x=>uuid(x?.userId)&&uuid(x?.tenantId)&&uuid(x?.authSessionId)&&id(x?.requestId);
function createPostgresOfferStore({pool,readSession,clock=Date.now}={}){
 if(typeof pool?.connect!=='function'||typeof pool?.query!=='function'||typeof readSession!=='function')throw Error('OFFER_STORE_REQUIRED');
 async function fresh(x){
  const s=await readSession({userId:x.userId,sessionId:x.authSessionId});
  return s?.id===x.authSessionId&&s.userId===x.userId&&s.revoked===false&&Number.isSafeInteger(s.expiresAt)&&s.expiresAt>clock()?s:null;
 }
 async function claimOffer(x){
  const no={ok:false};
  if(!scope(x)||typeof x.offer!=='string'||x.offer.length>262144||!/^v=0\r?\n/.test(x.offer)||!/^m=audio /m.test(x.offer)||/^m=video /m.test(x.offer))return no;
  const s=await fresh(x);if(!s)return no;
  const digest=createHash('sha256').update(x.offer,'utf8').digest('hex');
  const c=await pool.connect();let discard=false;
  try{
   await c.query('BEGIN');
   // The helper locks profile/consent/reservation/job and consumes the one-time claim.
   const r=await c.query('select * from vita_private.claim_realtime_offer($1,$2,$3,$4,$5,$6)',[x.userId,x.tenantId,x.requestId,x.authSessionId,new Date(s.expiresAt),digest]);
   const j=r?.rows?.length===1?r.rows[0]:null;
   const deadline=new Date(j?.deadline).getTime();
   if(!uuid(j?.claim_id)||!id(j.model)||!Number.isSafeInteger(deadline)||deadline<=clock()||deadline>s.expiresAt){await c.query('ROLLBACK');return no}
   await c.query('COMMIT');
   return {ok:true,claimId:j.claim_id,job:{userId:x.userId,tenantId:x.tenantId,authSessionId:x.authSessionId,requestId:x.requestId,provider:'openai',model:j.model,status:'dispatching',deadline}};
  }catch{try{await c.query('ROLLBACK')}catch{discard=true}return no}
  finally{c.release(discard)}
 }
 async function authorizeDelivery(x){
  if(!scope(x)||!uuid(x.claimId)||typeof x.providerSessionId!=='string'||!/^rtc_[A-Za-z0-9_-]{1,120}$/.test(x.providerSessionId))return false;
  const s=await fresh(x);if(!s)return false;
  const r=await pool.query(`select exists(select 1 from vita_private.voice_jobs j
   join vita_private.realtime_calls c using(user_id,tenant_id,request_id)
   join vita_private.budget_reservations b using(user_id,tenant_id,request_id)
   join vita_private.profiles p using(user_id,tenant_id)
   join vita_private.voice_quotes q on q.user_id=j.user_id and q.tenant_id=j.tenant_id and q.consumed_request_id=j.request_id
   where j.user_id=$1 and j.tenant_id=$2 and j.request_id=$3 and j.auth_session_id=$4 and j.claim_id=$5 and c.provider_session_id=$6
   and j.stop_requested_at is null and j.state='accepted' and c.state='open' and j.offer_digest is not null and j.deadline>clock_timestamp() and j.deadline<=$7
   and b.state='reserved' and b.provider='openai' and q.auth_session_id=j.auth_session_id and q.quote_id=b.quote_id and q.provider=b.provider and q.model=b.model and q.amount_micro=b.amount_micro
   and p.status='active' and p.adult_eligible and exists(select 1 from vita_private.consents g where g.user_id=j.user_id and g.tenant_id=j.tenant_id and g.scope='microphone.live' and g.status='granted' and g.policy_version='vita-consent-v1' and g.granted_at<=clock_timestamp() and g.expires_at>=j.deadline)) as allowed`,[x.userId,x.tenantId,x.requestId,x.authSessionId,x.claimId,x.providerSessionId,new Date(s.expiresAt)]);
  return r?.rows?.length===1&&r.rows[0].allowed===true;
 }
 return {claimOffer,authorizeDelivery};
}
export {createPostgresOfferStore};
