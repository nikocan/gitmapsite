import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdtemp, mkdir, writeFile, chmod, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { createAgentWorkspace } from "./agent-workspace.mjs";

// Internal adapter only. Use a dedicated worker host, never the public API host.
// Docker daemon access is privileged; only this trusted supervisor may hold it.
const imageId = /^sha256:[a-f0-9]{64}$/;
const cleanEnv = {PATH:"/usr/bin:/bin",HOME:"/nonexistent"};
const outputLimit = 16000;
export function dockerCommand(args,{signal,timeoutMs=30000}={}) {
  return new Promise((resolve,reject)=>{
    if(signal?.aborted)return reject(signal.reason);
    const child=spawn("/usr/bin/docker",["--host","unix:///var/run/docker.sock",...args],{env:cleanEnv,stdio:["ignore","pipe","pipe"],shell:false});
    let output="",timedOut=false,aborted=false;
    const collect=b=>{if(output.length<outputLimit)output+=(b.toString("utf8")).slice(0,outputLimit-output.length);};
    child.stdout.on("data",collect);child.stderr.on("data",collect);
    const abort=()=>{aborted=true;child.kill("SIGKILL");};
    const timer=setTimeout(()=>{timedOut=true;child.kill("SIGKILL");},timeoutMs);
    const clear=()=>{clearTimeout(timer);signal?.removeEventListener("abort",abort);};
    signal?.addEventListener("abort",abort,{once:true});
    if(signal?.aborted)abort();
    child.once("error",e=>{clear();reject(e);});
    child.once("close",code=>{clear();resolve({code,output,timedOut,aborted});});
  });
}
export function containerSpec({name,image,root,testPath}) {
  if(!/^gitmap-agent-[a-f0-9-]{36}$/.test(name)||!imageId.test(image)||typeof root!=="string"||!root.startsWith("/")||root.includes(","))throw new Error("invalid_executor_config");
  if(!/^(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_.-]+\.test\.(?:js|mjs|cjs)$/.test(testPath)||testPath.split("/").some(x=>x.startsWith(".")))throw new Error("invalid_test_path");
  return ["create","--name",name,"--pull=never","--network=none","--read-only","--user=65534:65534","--cap-drop=ALL","--security-opt=no-new-privileges","--pids-limit=64","--memory=256m","--memory-swap=256m","--cpus=0.5","--ulimit=nofile=256:256","--log-driver=none","--tmpfs=/tmp:rw,noexec,nosuid,nodev,size=32m","--mount",`type=bind,src=${root},dst=/workspace,readonly`,"--workdir=/workspace","--entrypoint=node",image,"--test",`/workspace/${testPath}`];
}
// Verification here is only the exit status of the selected test file. A trusted
// evaluator must supply independent acceptance tests before publishing anything.
export async function executeSnapshot({snapshot,testPath,image,signal,command=dockerCommand,timeoutMs=30000}={}) {
  if(!imageId.test(image)||!Number.isSafeInteger(timeoutMs)||timeoutMs<100||timeoutMs>120000)throw new Error("invalid_executor_config");
  const files=createAgentWorkspace(snapshot).exportSnapshot();
  if(!files.some(f=>f.path===testPath))throw new Error("missing_test_file");
  const name="gitmap-agent-"+randomUUID(),root=await mkdtemp(join(tmpdir(),"gitmap-exec-"));
  let attempted=false,created=false,cleaned=false,result={status:"failed",output:""};
  try{
    await chmod(root,0o755);
    for(const f of files){const path=join(root,f.path);await mkdir(dirname(path),{recursive:true,mode:0o755});await writeFile(path,f.content,{mode:0o644,flag:"wx"});}
    const spec=containerSpec({name,image,root,testPath});
    signal?.throwIfAborted();attempted=true;
    const c=await command(spec,{signal,timeoutMs:15000});
    if(c.code===0&&!c.timedOut&&!c.aborted){created=true;signal?.throwIfAborted();
      const r=await command(["start","--attach",name],{signal,timeoutMs});
      result={status:r.aborted||signal?.aborted?"cancelled":r.timedOut?"timed_out":r.code===0?"passed":"failed",output:String(r.output??"").slice(0,outputLimit)};
    }else result={status:signal?.aborted||c.aborted?"cancelled":c.timedOut?"timed_out":"failed",output:"Container creation failed"};
  }catch{result={status:signal?.aborted?"cancelled":"failed",output:"Executor unavailable or interrupted"};}
  finally{
    if(attempted){try{const r=await command(["rm","--force",name],{timeoutMs:15000});cleaned=created&&r.code===0&&!r.timedOut&&!r.aborted;}catch{cleaned=false;}}
    else cleaned=true;
    if(cleaned){try{await rm(root,{recursive:true,force:true});}catch{cleaned=false;}}
  }
  // A failed/timed out create may have reached the daemon. Never attest cleanup
  // in that case; leave the workspace and container name for reconciliation.
  return {...result,status:cleaned?result.status:"cleanup_required",cleanupRequired:!cleaned,...(!cleaned?{recovery:{name,root}}:{})};
}
