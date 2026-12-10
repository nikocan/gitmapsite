// Server-only session reader. Dedicated read privileges on selected Auth columns.
// VITA applies an explicit, conservative max age/idle policy independently of
// Supabase's refresh-time enforcement; it is not a replacement for Auth SDK JWT checks.
const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
const ms=x=>x===null||x===undefined?NaN:new Date(x).getTime();
const valid=x=>Number.isSafeInteger(x)&&x>0;
function createAuthSessionReader({pool,maxSessionMs,maxIdleMs,clock=Date.now}={}){
 if(typeof pool?.query!=='function'||typeof clock!=='function'||!valid(maxSessionMs)||!valid(maxIdleMs)||maxSessionMs>30*86400000||maxIdleMs>maxSessionMs)throw Error('EXPLICIT_SESSION_POLICY_REQUIRED');
 return async function readSession({userId,sessionId}={}){
  if(!uuid(userId)||!uuid(sessionId))return null;
  try{
   const r=await pool.query(`select s.id,s.user_id,s.created_at,s.refreshed_at,s.not_after
    from auth.sessions s join auth.users u on u.id=s.user_id
    where s.id=$1 and s.user_id=$2 and u.deleted_at is null
    and u.is_anonymous is false and (u.banned_until is null or u.banned_until<=clock_timestamp())`,[sessionId,userId]);
   const s=r?.rows?.length===1?r.rows[0]:null;
   if(s?.id!==sessionId||s.user_id!==userId)return null;
   const now=clock(),created=ms(s.created_at),refreshed=s.refreshed_at===null?created:ms(s.refreshed_at);
   const hard=s.not_after===null?Infinity:ms(s.not_after);
   if(!valid(now)||!valid(created)||!valid(refreshed)||created>now||refreshed<created||refreshed>now||!(hard===Infinity||valid(hard)))return null;
   const expiresAt=Math.min(created+maxSessionMs,refreshed+maxIdleMs,hard);
   if(!valid(expiresAt)||expiresAt<=now)return null;
   return {id:sessionId,userId,revoked:false,expiresAt};
  }catch{return null}
 };
}
export {createAuthSessionReader};
