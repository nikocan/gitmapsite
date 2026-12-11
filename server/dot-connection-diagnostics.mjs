// Pure diagnosis; never grants scopes or changes credentials.
export function diagnoseConnection({provider, status, requiredScopes=[], grantedScopes=[], accountMatches=true, expired=false, connected=false}={}) {
  const missing=requiredScopes.filter(s=>!grantedScopes.includes(s));
  if(!accountMatches) return {code:"account_mismatch",action:"user_reconnect",automatic:false};
  if(expired || status===401) return {code:"expired_or_unauthorized",action:"refresh_or_reconnect",automatic:false};
  if(missing.length || status===403) return {code:"permission_missing",action:"user_consent",missing,automatic:false};
  if(status===429 || status>=500) return {code:"temporary_failure",action:"bounded_retry",automatic:true};
  if(!connected) return {code:"not_connected",action:"user_connect",automatic:false};
  return {code:"healthy",action:"none",automatic:false};
}
