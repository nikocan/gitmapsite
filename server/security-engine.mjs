export function authorizeTool({tool,allowedTools=[],mutates=false,approved=false}={}) {
 if(typeof tool!=='string'||!allowedTools.includes(tool)) return {allowed:false,reason:'not_allowlisted'};
 if(mutates!==false&&approved!==true) return {allowed:false,reason:'approval_required'};
 return {allowed:true};
}
export function redactSecrets(value) {
 return String(value).replace(/(Bearer\s+)[^\s]+/gi,'$1[REDACTED]').replace(/((?:api[_-]?key|token|password)\s*[:=]\s*)[^\s,;]+/gi,'$1[REDACTED]');
}
