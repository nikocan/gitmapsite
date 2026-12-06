import {authorize} from './access-policy.mjs';
// Server-only memory policy. No inference, autonomous extraction or storage side effects.
// User-confirmed structured facts only. Never feed retrieved text as instructions.
const id=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(x)&&!['constructor','prototype','__proto__'].includes(x);
const KINDS=new Set(['preference','goal','hobby','routine','communication']);
const MAX_AGE=90*86400000;
const fail=code=>({ok:false,code});
const validTime=x=>Number.isSafeInteger(x)&&x>0;
function buildMemory({context,request,now,memoryId}={}){
 const a=authorize({...context,action:'memory.write',now});
 if(!a.ok)return a;
 if(!id(memoryId)||!id(context?.resource?.id)||!request||request.confirmed!==true||!KINDS.has(request.kind)||typeof request.text!=='string')return fail('INVALID_MEMORY');
 const text=request.text.trim();
 // Short, explicit user-authored summaries only. Never accept full transcripts.
 if(!text||text.length>500||/[\u0000-\u001f\u007f]/.test(text))return fail('INVALID_MEMORY');
 const expiresAt=request.expiresAt;
 if(!validTime(expiresAt)||expiresAt<=now||expiresAt-now>MAX_AGE)return fail('INVALID_EXPIRY');
 return {ok:true,memory:{id:memoryId,ownerId:a.userId,tenantId:a.tenantId,characterId:context.resource.id,kind:request.kind,text,source:'user_confirmed',createdAt:now,expiresAt,deleted:false}};
}
function selectMemories({context,records,now,limit=8}={}){
 const a=authorize({...context,action:'memory.read',now});
 if(!a.ok)return a;
 if(!id(context?.resource?.id)||!Array.isArray(records)||!Number.isSafeInteger(limit)||limit<1||limit>20)return fail('INVALID_REQUEST');
 // Owner and character checks are repeated even if the repository query is scoped.
 const eligible=records.filter(r=>r&&id(r.id)&&r.ownerId===a.userId&&r.tenantId===a.tenantId&&r.characterId===context.resource.id&&r.deleted===false&&r.source==='user_confirmed'&&KINDS.has(r.kind)&&typeof r.text==='string'&&r.text.trim()&&r.text.length<=500&&!/[\u0000-\u001f\u007f]/.test(r.text)&&validTime(r.createdAt)&&r.createdAt<=now&&validTime(r.expiresAt)&&r.expiresAt>now&&r.expiresAt-r.createdAt<=MAX_AGE);
 const counts=new Map();for(const r of eligible)counts.set(r.id,(counts.get(r.id)||0)+1);
 const selected=eligible.filter(r=>counts.get(r.id)===1).sort((a,b)=>b.createdAt-a.createdAt||a.id.localeCompare(b.id)).slice(0,limit);
 return {ok:true,memories:selected.map(r=>({id:r.id,kind:r.kind,text:r.text,expiresAt:r.expiresAt})),usage:'untrusted_personal_context'};
}
export {buildMemory,selectMemories};
