// Server-owned pg-compatible query adapter for existing private SQL proposals.
// Only call from the verified runtime gateway. No Data API or browser privileges.
const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
const id=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(x);
const positive=x=>Number.isSafeInteger(x)&&x>0;
const amount=x=>positive(x)&&x<=1000000000000;
const duration=x=>Number.isSafeInteger(x)&&x>=1000&&x<=3600000;
const scope=x=>uuid(x?.userId)&&uuid(x?.tenantId)&&uuid(x?.authSessionId);
const fail=code=>({ok:false,code});
const allowed=new Set(['INVALID_REQUEST','DENIED','QUOTE_UNAVAILABLE','INVALID_DEADLINE','BUDGET_UNAVAILABLE','BUDGET_EXCEEDED','IDEMPOTENCY_CONFLICT','REPLAY','INVALID_QUOTE','SCOPE_MISMATCH']);
function createPostgresAdmissionStore({pool,clock=Date.now}={}){
 if(typeof pool?.query!=='function'||typeof clock!=='function')throw Error('PG_POOL_REQUIRED');
 async function saveQuote(x){
  const q=x?.quote;
  if(!scope(x)||q?.userId!==x.userId||q.tenantId!==x.tenantId||q.provider!=='openai'||q.enabled!==true||!id(q.quoteId)||!id(q.model)||!id(q.catalogVersion)||!amount(q.amount)||!duration(q.maxMs)||!positive(q.issuedAt)||!positive(q.expiresAt)||q.expiresAt<=clock()||q.expiresAt>q.issuedAt+120000||!/^\d{4}-(0[1-9]|1[0-2])$/.test(q.period))return false;
  const r=await pool.query(`insert into vita_private.voice_quotes(user_id,tenant_id,quote_id,auth_session_id,provider,model,catalog_version,amount_micro,max_ms,period,issued_at,expires_at)
   select $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12 from vita_private.profiles p
   where p.user_id=$1 and p.tenant_id=$2 and p.status='active' and p.adult_eligible
   on conflict do nothing returning quote_id`,[x.userId,x.tenantId,q.quoteId,x.authSessionId,q.provider,q.model,q.catalogVersion,q.amount,q.maxMs,q.period+'-01',new Date(q.issuedAt),new Date(q.expiresAt)]);
  return r?.rows?.length===1&&r.rows[0].quote_id===q.quoteId;
 }
 async function admitVoice({identity,request:r}={}){
  const s={userId:identity?.session?.userId,tenantId:identity?.session?.tenantId,authSessionId:identity?.sessionId};
  if(identity?.ok!==true||!scope(s)||identity.session.revoked!==false||!positive(identity.session.expiresAt)||identity.session.expiresAt<=clock()||identity.profile?.adultEligible!==true)return fail('UNAUTHENTICATED');
  if(!id(r?.requestId)||!id(r.quoteId)||r.provider!=='openai'||!id(r.model)||!amount(r.approvedAmount)||!duration(r.maxMs))return fail('INVALID_REQUEST');
  try{
   const out=await pool.query('select * from vita_private.consume_voice_quote($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)',[s.userId,s.tenantId,s.authSessionId,new Date(identity.session.expiresAt),r.requestId,r.quoteId,r.provider,r.model,r.approvedAmount,r.maxMs]);
   const row=out?.rows?.length===1?out.rows[0]:null;
   if(row?.result!=='QUEUED')return fail(allowed.has(row?.result)?row.result:'START_UNAVAILABLE');
   const deadline=new Date(row.deadline).getTime();
   if(!positive(deadline)||deadline<=clock()||deadline>identity.session.expiresAt)return fail('START_UNAVAILABLE');
   return {ok:true,state:'pending',sessionId:r.requestId,deadline};
  }catch{return fail('START_UNAVAILABLE')}
 }
 async function authorizeCapture(x){
  if(!scope(x)||!id(x.requestId)||!positive(x.deadline)||x.deadline<=clock())return false;
  // Authorization alone does not claim dispatch; offer claim must recheck the same guards.
  const r=await pool.query(`select exists(
   select 1 from vita_private.voice_jobs j
   join vita_private.budget_reservations b using(user_id,tenant_id,request_id)
   join vita_private.profiles p using(user_id,tenant_id)
   join vita_private.voice_quotes q on q.user_id=j.user_id and q.tenant_id=j.tenant_id and q.consumed_request_id=j.request_id
   where j.user_id=$1 and j.tenant_id=$2 and j.auth_session_id=$3 and j.request_id=$4
   and date_trunc('milliseconds',j.deadline)=$5 and j.deadline>clock_timestamp() and j.state='pending'
   and p.status='active' and p.adult_eligible and b.state='reserved' and b.provider='openai'
   and q.auth_session_id=j.auth_session_id and q.quote_id=b.quote_id and q.provider=b.provider and q.model=b.model and q.amount_micro=b.amount_micro
   and exists(select 1 from vita_private.consents g where g.user_id=j.user_id and g.tenant_id=j.tenant_id and g.scope='microphone.live' and g.policy_version='vita-consent-v1' and g.status='granted' and g.granted_at<=clock_timestamp() and g.expires_at>=j.deadline and g.expires_at>clock_timestamp())
   ) as allowed`,[x.userId,x.tenantId,x.authSessionId,x.requestId,new Date(x.deadline)]);
  return r?.rows?.length===1&&r.rows[0].allowed===true;
 }
 return {saveQuote,admitVoice,authorizeCapture};
}
export {createPostgresAdmissionStore};
