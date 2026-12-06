// Explicitly composed local integration runtime. No environment auto-loading,
// default credentials, auto-listener, or production activation.
// The operator supplies a verified Auth SDK and fresh actual session reader.
import {createVitaRuntime} from './runtime-gateway.mjs';
import {createPostgresAdmissionStore} from './postgres-admission-store.mjs';
import {createPostgresOfferStore} from './postgres-offer-store.mjs';
import {createPostgresClosureStore} from './postgres-closure-store.mjs';
import {sweepRealtime} from './realtime-watchdog.mjs';
const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
function createPostgresRuntime({origin,pool,auth,issuer,readSession,clock=Date.now,catalog=[],config={},enabled=false,exchange,hangup,quoteId}={}){
 if(typeof pool?.query!=='function'||typeof pool?.connect!=='function'||typeof readSession!=='function'||typeof auth?.getClaims!=='function'||typeof auth?.getUser!=='function')throw Error('RUNTIME_DEPENDENCIES_REQUIRED');
 // Prevent mutable configuration from enabling a disabled runtime after startup.
 const media=Object.freeze({...config,models:Object.freeze(Array.isArray(config.models)?[...config.models]:[])});
 const rates=Object.freeze(catalog.map(x=>Object.freeze({...x})));
 async function checkedSession({userId,sessionId}={}){
  if(!uuid(userId)||!uuid(sessionId))return null;
  const s=await readSession({userId,sessionId});
  if(s?.id!==sessionId||s.userId!==userId||s.revoked!==false||!Number.isSafeInteger(s.expiresAt)||s.expiresAt<=clock())return null;
  return {id:sessionId,userId,revoked:false,expiresAt:s.expiresAt};
 }
 async function readContext({userId,sessionId}){
  const session=await checkedSession({userId,sessionId});if(!session)return null;
  const r=await pool.query('select user_id,tenant_id,status,adult_eligible from vita_private.profiles where user_id=$1',[userId]);
  const p=r?.rows?.length===1?r.rows[0]:null;
  if(p?.user_id!==userId||!uuid(p.tenant_id)||p.status!=='active'||session.expiresAt<=clock())return null;
  return {session,profile:{userId,tenantId:p.tenant_id,status:p.status,adultEligible:p.adult_eligible===true}};
 }
 const admission=createPostgresAdmissionStore({pool,clock});
 const offer=createPostgresOfferStore({pool,clock,readSession:checkedSession});
 const closure=createPostgresClosureStore({pool});
 const store={
  ...admission,...offer,...closure.supervisor,requestStop:closure.requestStop,
  authorizeCapture:async x=>{
   const s=await checkedSession({userId:x.userId,sessionId:x.authSessionId});
   return Boolean(s&&x.deadline<=s.expiresAt&&await admission.authorizeCapture(x));
  }
 };
 const runtime=createVitaRuntime({origin,enabled:enabled===true,auth,issuer,readContext,store,catalog:rates,config:media,clock,exchange,hangup,quoteId});
 let sweepInFlight=null;
 function sweep({limit=10}={}){
  if(sweepInFlight)return Promise.resolve({ok:false,code:'SWEEP_BUSY'});
  const task=Promise.resolve().then(()=>sweepRealtime({store:closure.watchdog,config:media,clock,hangup,limit}));
  sweepInFlight=task;
  return task.finally(()=>{if(sweepInFlight===task)sweepInFlight=null});
 }
 // Bind only to loopback; caller must explicitly start/stop. No background scheduler.
 function listen(){return new Promise((resolve,reject)=>{
  const onError=e=>reject(e);runtime.once('error',onError);
  runtime.listen(Number(origin.split(':').at(-1)),'127.0.0.1',()=>{runtime.off('error',onError);resolve({ok:true,origin})});
 })}
 function close(){return new Promise((resolve,reject)=>runtime.close(e=>e?reject(e):resolve()))}
 return {listen,close,sweep,server:runtime};
}
export {createPostgresRuntime};
