import { createHash } from "node:crypto";
import { createAgentWorkspace } from "./agent-workspace.mjs";
import { runAgent } from "./agent-core.mjs";

const digest = value => createHash("sha256").update(JSON.stringify(value)).digest("hex");
const ordered = snapshot => createAgentWorkspace(snapshot).exportSnapshot().sort((a,b)=>a.path<b.path?-1:a.path>b.path?1:0);
export const snapshotDigest = snapshot => digest(ordered(snapshot));
const changedPaths = (before,after) => {
  const a=new Map(before.map(f=>[f.path,f.content])),b=new Map(after.map(f=>[f.path,f.content]));
  return [...new Set([...a.keys(),...b.keys()])].filter(p=>a.get(p)!==b.get(p)).sort();
};
// Internal gate: approved paths and check implementations come from the trusted
// server, not the model. A passing check is not authorization to deploy.
export function createQualityGate({baseline,allowedPaths,checks}={}) {
  const original=ordered(baseline);
  if(!Array.isArray(allowedPaths)||allowedPaths.some(p=>typeof p!=="string"))throw new Error("invalid_scope");
  const scope=new Set(allowedPaths);
  if(!Array.isArray(checks)||!checks.length||checks.length>12)throw new Error("required_checks_missing");
  const ids=new Set(),suite=checks.map(c=>{
    if(!/^[a-z][a-z0-9_-]{0,63}$/.test(c?.id)||ids.has(c.id)||typeof c.run!=="function"||!/^sha256:[a-f0-9]{64}$/.test(c.version))throw new Error("invalid_check");
    ids.add(c.id);return {id:c.id,version:c.version,run:c.run};
  });
  const baselineHash=snapshotDigest(original),suiteHash=digest(suite.map(({id,version})=>({id,version})));
  async function evaluate(snapshot,{signal}={}){
    signal?.throwIfAborted();const candidate=ordered(snapshot),revision=snapshotDigest(candidate),paths=changedPaths(original,candidate);
    const report={baselineHash,suiteHash,revision,changedPaths:paths,checks:[]};
    if(paths.some(p=>!scope.has(p)))return {...report,ok:false,status:"out_of_scope",evidence:[]};
    if(!paths.length)return {...report,ok:false,status:"no_change",evidence:[]};
    for(const check of suite){
      signal?.throwIfAborted();let result;
      try{result=await check.run({snapshot:structuredClone(candidate),signal,revision});}
      catch{signal?.throwIfAborted();result={status:"error"};}
      signal?.throwIfAborted();
      const passed=result?.status==="passed"&&result.cleanupRequired===false&&result.revision===revision&&typeof result.evidence==="string"&&!!result.evidence.trim();
      report.checks.push({id:check.id,status:passed?"passed":result?.cleanupRequired?"cleanup_required":"failed",detail:typeof result?.evidence==="string"?result.evidence.slice(0,1000):"No valid evidence"});
      if(result?.cleanupRequired)return {...report,ok:false,status:"cleanup_required",evidence:[],requiresWorkerCleanup:true};
    }
    const ok=report.checks.length===suite.length&&report.checks.every(c=>c.status==="passed");
    return {...report,ok,status:ok?"verified":"checks_failed",evidence:ok?report.checks.map(c=>c.id+": "+c.detail):[]};
  }
  return {evaluate,baselineHash,suiteHash};
}
// Return only a verified candidate. Failed/aborted attempts are rolled back.
// No export to GitHub or production is performed here.
export async function runQualityAgent({workspace,gate,config,signal}={}){
  let report=null,blocked=false;
  try{
    const result=await runAgent({...config,tools:workspace.tools,signal,authorize:async req=>!blocked&&await config.authorize(req)===true,
      verify:async ({signal:stop})=>{
        if(blocked)return {ok:false,reason:"cleanup_required"};
        report=await gate.evaluate(workspace.exportSnapshot(),{signal:stop});
        if(report.requiresWorkerCleanup)blocked=true;
        return {ok:report.ok,evidence:report.evidence,reason:report.status,checks:report.checks};
      }});
    if(!blocked&&result.status==="verified"&&report?.ok&&snapshotDigest(workspace.exportSnapshot())===report.revision){
      return {status:"verified",report,snapshot:workspace.exportSnapshot(),events:result.events};
    }
    workspace.rollback();return {status:blocked?"cleanup_required":result.status==="verified"?"stale_verification":result.status,report,requiresWorkerCleanup:blocked||result.requiresWorkerCleanup===true,events:result.events};
  }catch(error){workspace.rollback();throw error;}
}
