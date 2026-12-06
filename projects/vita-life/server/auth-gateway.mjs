// Server only. Inject a server-owned Supabase Auth SDK instance, never a client-supplied verifier.
// readContext must read a trusted, current session row and its profile in the dedicated database.
// No JWT decoding without verification, no user metadata authorization, no browser credentials.
const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
const deny=code=>({ok:false,code});
function bearer(header){
 if(typeof header!=='string'||header.length>8192)return null;
 const m=/^Bearer ([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/i.exec(header);
 return m?.[1]??null;
}
async function authenticate({authorization,auth,issuer,readContext,clock=Date.now}={}){
 const token=bearer(authorization);
 if(!token)return deny('UNAUTHENTICATED');
 if(typeof issuer!=='string'||!/^https:\/\/[a-z0-9.-]+\/auth\/v1$/.test(issuer)||typeof auth?.getClaims!=='function'||typeof auth?.getUser!=='function'||typeof readContext!=='function')return deny('AUTH_UNAVAILABLE');
 try{
  const verified=await auth.getClaims(token);
  const c=verified?.data?.claims;
  const now=clock();
  if(verified?.error||!c||c.iss!==issuer||!(c.aud==='authenticated'||Array.isArray(c.aud)&&c.aud.includes('authenticated'))||c.role!=='authenticated'||!uuid(c.sub)||!uuid(c.session_id)||!Number.isSafeInteger(c.exp)||!Number.isSafeInteger(c.exp*1000)||!Number.isSafeInteger(now)||c.exp*1000<=now||c.is_anonymous!==false)return deny('UNAUTHENTICATED');
  const user=await auth.getUser(token);
  if(user?.error||user?.data?.user?.id!==c.sub||user?.data?.user?.is_anonymous!==false)return deny('UNAUTHENTICATED');
  const ctx=await readContext({userId:c.sub,sessionId:c.session_id});
  // Context lookup must enforce real session expiry/revocation, including sign-out.
  const session=ctx?.session,profile=ctx?.profile;
  const checkedAt=clock();
  if(!Number.isSafeInteger(checkedAt)||!session||session.id!==c.session_id||session.userId!==c.sub||session.revoked!==false||!Number.isSafeInteger(session.expiresAt)||Math.min(session.expiresAt,c.exp*1000)<=checkedAt)return deny('UNAUTHENTICATED');
  if(!profile||profile.userId!==c.sub||!uuid(profile.tenantId)||profile.status!=='active')return deny('PROFILE_UNAVAILABLE');
  // Explicitly project only trusted fields; never echo tokens or metadata.
  return {ok:true,session:{userId:c.sub,tenantId:profile.tenantId,revoked:false,expiresAt:Math.min(session.expiresAt,c.exp*1000)},profile:{userId:c.sub,tenantId:profile.tenantId,status:'active',adultEligible:profile.adultEligible===true},sessionId:c.session_id};
 }catch{return deny('AUTH_UNAVAILABLE')}
}

export {authenticate,bearer};
