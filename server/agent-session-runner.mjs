import { runAgent } from "./agent-core.mjs";
// Internal worker adapter; requires trusted model/tools/verifier and an actual
// supervisor that terminates the isolated worker. Do not expose to clients.
export async function runSessionAgent({store,owner,id,config,cleanup,signal,leaseMs=30000,pollMs=1000}) {
  if(typeof cleanup!=="function"||!config||typeof config.authorize!=="function")throw new TypeError("trusted worker configuration required");
  if(!Number.isSafeInteger(leaseMs)||leaseMs<1000||leaseMs>600000)throw new TypeError("invalid lease");
  if(!Number.isSafeInteger(pollMs)||pollMs<10||pollMs>leaseMs/2)throw new TypeError("invalid polling interval");
  const claim=store.claim(owner,id,leaseMs);if(!claim)return null;
  const {token,session}=claim,ctl=new AbortController();
  const stop=signal?AbortSignal.any([ctl.signal,signal]):ctl.signal;
  const abort=()=>ctl.abort(new Error("worker fenced or cancelled"));
  const guard=()=>{
    try{
      if(stop.aborted)return false;
      if(store.get(owner,id)?.status!=="running"||!store.heartbeat(owner,id,token,leaseMs)){abort();return false;}
      return true;
    }catch{abort();return false;}
  };
  const timer=setInterval(guard,pollMs);
  let result;
  try{
    result=await runAgent({...config,goal:session.goal,signal:stop,
      authorize:async request=>guard() && await config.authorize(request)===true && guard(),
      onEvent:event=>{
        try{
          if(!store.append(owner,id,token,event.type,Object.fromEntries(Object.entries(event).filter(([k])=>!["seq","type"].includes(k)))))abort();
        }catch{abort();}
      }});
  }catch{result={status:"failed"};}
  finally{clearInterval(timer);}
  // Lock the project before cleanup, even on success. A stale worker may not
  // publish results, but its supervisor still must terminate it.
  let recorded=false,cleaned=false;
  try{recorded=store.finish(owner,id,token,{...result,requiresWorkerCleanup:true});if(!recorded)store.recoverExpired();}
  finally{
    try{cleaned=await cleanup({owner,id,token})===true;}catch{cleaned=false;}
    if(cleaned)store.acknowledgeCleanup(owner,id,token);
  }
  return {recorded,cleaned,session:store.get(owner,id)};
}
