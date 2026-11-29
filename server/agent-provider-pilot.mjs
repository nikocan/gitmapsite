import { runAgent, jsonDecisionAdapter } from "./agent-core.mjs";

// A fixed, non-production fixture. No shell, filesystem, credentials, external
// skill content, user prompts or project data are accessible to the model.
export async function runProviderPilot({chat,signal}={}) {
  if(typeof chat!=="function")throw new TypeError("chat required");
  let calls=0,policy={allowOverlap:true,slotMinutes:30};
  const usage={input:0,output:0,unmeasuredCalls:0};
  const decide=jsonDecisionAdapter(async (messages,{signal:stop})=>{
    if(++calls>6)throw new Error("call_budget");
    stop.throwIfAborted();
    const result=await chat(messages,{signal:stop,maxTokens:1024});
    const i=result?.usage?.prompt_tokens,o=result?.usage?.completion_tokens;
    if(Number.isSafeInteger(i)&&i>=0&&Number.isSafeInteger(o)&&o>=0){usage.input+=i;usage.output+=o;}
    else usage.unmeasuredCalls++;
    return result;
  });
  const tools={
    read_policy:{description:"Read the current synthetic booking configuration.",schema:{type:"object",additionalProperties:false},validate:a=>Object.keys(a).length===0,run:()=>({ok:true,policy:{...policy}})},
    edit_policy:{description:"Set allowOverlap to a boolean. Do not change slotMinutes.",schema:{type:"object",properties:{allowOverlap:{type:"boolean"}},required:["allowOverlap"],additionalProperties:false},
      validate:a=>Object.keys(a).length===1&&typeof a.allowOverlap==="boolean",
      run:a=>{policy={...policy,allowOverlap:a.allowOverlap};return {ok:true,policy:{...policy}};}}
  };
  const result=await runAgent({goal:"Inspect the synthetic booking policy, disable overlapping appointments, retain 30 minute slots, and finish for independent verification.",decide,tools,
    authorize:({name})=>Object.hasOwn(tools,name),verify:()=>policy.allowOverlap===false&&policy.slotMinutes===30?{ok:true,evidence:["Fixture: overlapping appointments disabled","Fixture: 30 minute slot duration retained"]}:{ok:false,reason:"Booking policy does not meet target"},maxSteps:6,timeoutMs:90000,signal});
  return {status:result.status,steps:result.steps,calls,usage,evidence:result.evidence||[],events:result.events,fixture:true};
}

// Transactional daily reservation. Failed attempts remain counted.
// Server-wide cap, no client supplied budget. Not a monetary billing ledger.
export function createPilotQuota(db,{maxPerDay=3,now=Date.now}={}){
  if(!Number.isSafeInteger(maxPerDay)||maxPerDay<1||maxPerDay>10)throw new TypeError("invalid pilot limit");
  db.exec("CREATE TABLE IF NOT EXISTS agent_pilot_quota(day TEXT PRIMARY KEY, attempts INTEGER NOT NULL)");
  const reserve=db.prepare("INSERT INTO agent_pilot_quota(day,attempts) VALUES(?,1) ON CONFLICT(day) DO UPDATE SET attempts=attempts+1 WHERE attempts<?");
  return {reserve:()=>reserve.run(new Date(now()).toISOString().slice(0,10),maxPerDay).changes===1};
}
