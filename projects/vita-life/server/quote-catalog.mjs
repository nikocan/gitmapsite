// Server-side, provider-neutral catalog. All catalog entries must be verified by
// an operator against the provider contract. No built-in live prices or models.
// USD micro-units. Rates are conservative integer upper bounds, not estimates
// inferred from user input. A provider without an enforceable bound stays disabled.
const id=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(x)&&!['__proto__','constructor','prototype'].includes(x);
const positive=x=>Number.isSafeInteger(x)&&x>0;
const MAX=1_000_000_000_000;
const fail=code=>({ok:false,code});
function makeQuote({identity,request,catalog,now,quoteId}={}){
 if(!identity?.ok||!id(identity.session?.userId)||!id(identity.session?.tenantId)||identity.session.revoked!==false||!positive(identity.session.expiresAt)||!positive(now)||identity.session.expiresAt<=now)return fail('UNAUTHENTICATED');
 if(!id(quoteId)||!id(request?.provider)||!id(request?.model)||!Number.isSafeInteger(request.maxMs)||request.maxMs<1000||request.maxMs>3600000)return fail('INVALID_REQUEST');
 if(!Array.isArray(catalog))return fail('CATALOG_UNAVAILABLE');
 const entries=catalog.filter(x=>x?.provider===request.provider&&x?.model===request.model);
 if(entries.length!==1)return fail('MODEL_UNAVAILABLE');
 const c=entries[0];
 if(c.enabled!==true||c.enforceableBound!==true||!id(c.version)||!positive(c.verifiedAt)||c.verifiedAt>now||!positive(c.validUntil)||c.validUntil<=now||!positive(c.maxMs)||request.maxMs>c.maxMs||!positive(c.microPerSecond)||c.microPerSecond>MAX||!Number.isSafeInteger(c.setupMicro)||c.setupMicro<0||c.setupMicro>MAX)return fail('MODEL_UNAVAILABLE');
 const amountBig=BigInt(Math.ceil(request.maxMs/1000))*BigInt(c.microPerSecond)+BigInt(c.setupMicro);
 if(amountBig>BigInt(MAX))return fail('QUOTE_TOO_LARGE');
 const amount=Number(amountBig);
 const date=new Date(now);
 if(!Number.isFinite(date.getTime())||date.getUTCFullYear()<1970||date.getUTCFullYear()>9999)return fail('INVALID_TIME');
 const period=date.toISOString().slice(0,7);
 const next=new Date(now);next.setUTCDate(1);next.setUTCHours(0,0,0,0);next.setUTCMonth(next.getUTCMonth()+1);
 const deadline=Math.min(identity.session.expiresAt,c.validUntil,next.getTime())-request.maxMs;
 // Never quote a session whose latest permitted start would cross UTC period,
 // authorization expiry or verified catalog validity.
 const expiresAt=Math.min(now+120000,deadline);
 if(!positive(expiresAt)||expiresAt<=now)return fail('DURATION_UNAVAILABLE');
 return {ok:true,quote:{quoteId,userId:identity.session.userId,tenantId:identity.session.tenantId,provider:c.provider,model:c.model,catalogVersion:c.version,amount,maxMs:request.maxMs,period,issuedAt:now,expiresAt,enabled:true}};
}
export {makeQuote};
