// Server-only policy core. Inputs MUST come from verified session and trusted database reads.
// This module does not authenticate a token, persist a grant or implement a database transaction.
const RULES=Object.freeze({
 'account.export':{adult:false,owned:false,scope:null},
 'account.delete':{adult:false,owned:false,scope:null},
 'consent.revoke':{adult:false,owned:false,scope:null},
 'character.read':{adult:true,owned:true,scope:null},
 'character.write':{adult:true,owned:true,scope:null},
 'memory.read':{adult:true,owned:true,scope:'memory.personal'},
 'memory.write':{adult:true,owned:true,scope:'memory.personal'},
 'voice.start':{adult:true,owned:false,scope:'microphone.live'},
 'vision.analyze':{adult:true,owned:false,scope:'camera.share'},
 'location.share':{adult:true,owned:false,scope:'location.share'},
 'motion.learn':{adult:true,owned:false,scope:'motion.training'},
 'connector.read':{adult:true,owned:true,scope:'connector.read'},
 'connector.write':{adult:true,owned:true,scope:'connector.write'}
});
const POLICY_VERSION='vita-consent-v1';
const safeId=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(x);
const timestamp=x=>Number.isSafeInteger(x)&&x>0;
const denied=code=>({ok:false,code});
function authorize({action,session,profile,resource,grants,now=Date.now()}={}){
 if(!timestamp(now))return denied('INVALID_TIME');
 if(typeof action!=='string'||!Object.hasOwn(RULES,action))return denied('UNKNOWN_ACTION');
 if(!session||!safeId(session.userId)||!safeId(session.tenantId)||session.revoked!==false||!timestamp(session.expiresAt)||session.expiresAt<=now)return denied('UNAUTHENTICATED');
 if(!profile||profile.userId!==session.userId||profile.tenantId!==session.tenantId||profile.status!=='active')return denied('PROFILE_UNAVAILABLE');
 const rule=RULES[action];
 if(rule.adult&&profile.adultEligible!==true)return denied('AGE_REQUIRED');
 if(rule.owned&&(!resource||resource.ownerId!==session.userId||resource.tenantId!==session.tenantId||resource.deleted!==false))return denied('RESOURCE_UNAVAILABLE');
 if(rule.scope){
  // Exactly one current grant per scope; inconsistent or stale records deny by default.
  const matches=Array.isArray(grants)?grants.filter(g=>g&&g.scope===rule.scope&&g.userId===session.userId&&g.tenantId===session.tenantId):[];
  if(matches.length!==1)return denied('CONSENT_REQUIRED');
  const g=matches[0];
  if(g.policyVersion!==POLICY_VERSION||g.status!=='granted'||!timestamp(g.grantedAt)||g.grantedAt>now||!timestamp(g.expiresAt)||g.expiresAt<=now||g.expiresAt<=g.grantedAt)return denied('CONSENT_REQUIRED');
 }
 return {ok:true,userId:session.userId,tenantId:session.tenantId,scope:rule.scope};
}

export {authorize,POLICY_VERSION};
