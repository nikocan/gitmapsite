import {test} from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {spawn,execFileSync} from 'node:child_process';
import {once} from 'node:events';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {randomBytes} from 'node:crypto';
import {setTimeout as delay} from 'node:timers/promises';
const server=fileURLToPath(new URL('./server.mjs',import.meta.url));
test('actual HTTP server: admin authorization, persistent queue, provider transport and restart',{timeout:90000},async t=>{
 const dir=mkdtempSync(join(tmpdir(),'gitmap-agent-http-'));
 const requests=[];
 let fail=false;
 const ai=http.createServer(async(req,res)=>{
   let body='';for await(const chunk of req)body+=chunk;
   res.setHeader('content-type','application/json');
   if(req.url.endsWith('/models'))return res.end(JSON.stringify({data:[{id:'fixture-model'}]}));
   if(!req.url.endsWith('/chat/completions')){res.statusCode=404;return res.end('{}');}
   const j=JSON.parse(body);requests.push(j);
   if(fail){res.statusCode=503;return res.end('{"error":"fixture unavailable"}');}
   if(j.model!=='fixture-model'){res.statusCode=400;return res.end('{"error":"wrong model"}');}
   const state=JSON.parse(j.messages.at(-1).content);
   let action={type:'finish',summary:'Fixture complete'};
   if(!state.history.length)action={type:'tool',name:'read_file',args:{path:'booking.json',offset:0}};
   else if(state.history.at(-1).name==='read_file'){
     const r=JSON.parse(state.history.at(-1).output);action={type:'tool',name:'replace_text',args:{path:'booking.json',expectedSha:r.sha256,before:'true',after:'false'}};
   }
   res.end(JSON.stringify({choices:[{message:{content:JSON.stringify(action)},finish_reason:'stop'}],usage:{prompt_tokens:50,completion_tokens:20,total_tokens:70}}));
 });
 ai.listen(0,'127.0.0.1');await once(ai,'listening');
 const env={...process.env,PORT:'0',DB_PATH:join(dir,'db.sqlite'),ADMIN_EMAIL:'owner@example.test',SECRET:randomBytes(32).toString('hex'),AI_BASE:'http://127.0.0.1:'+ai.address().port+'/v1',AI_KEY:'fixture-key',AI_MODEL:'fixture-model',AI_MODELS:'fixture-model',AGENT_QUEUE_PILOT:'1',AGENT_PROJECT_DRAFTS:'1',OPENROUTER_API_KEY:'',ANTHROPIC_API_KEY:'',OPENAI_API_KEY:'',GEMINI_API_KEY:'',DEEPSEEK_API_KEY:''};
 const password=execFileSync(process.execPath,[server,'create-admin'],{env,encoding:'utf8',timeout:15000}).match(/Şifre: (\S+)/)[1];
 let child=null;
 const stop=async()=>{if(child&&child.exitCode===null){const done=once(child,'exit');child.kill();await done;}child=null;};
 t.after(async()=>{await stop();ai.closeAllConnections();await new Promise(r=>ai.close(r));rmSync(dir,{recursive:true,force:true});});
 async function boot(flag='1'){
   child=spawn(process.execPath,[server],{env:{...env,AGENT_QUEUE_PILOT:flag},stdio:['ignore','pipe','inherit']});
   const port=await new Promise((resolve,reject)=>{
     let out='';const timer=setTimeout(()=>reject(Error('server startup timeout')),15000);
     child.stdout.on('data',d=>{out+=d;const m=out.match(/API :(\d+)/);if(m){clearTimeout(timer);resolve(m[1]);}});
     child.once('exit',c=>{clearTimeout(timer);reject(Error('server exited '+c));});
   });
   return async(method,path,body,token)=>{
     const r=await fetch('http://127.0.0.1:'+port+'/api/'+path,{method,headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:body==null?undefined:JSON.stringify(body),signal:AbortSignal.timeout(10000)});
     return {statusCode:r.status,...await r.json()};
   };
 }
 let req=await boot();
 const admin=(await req('POST','auth/login',{email:env.ADMIN_EMAIL,password})).token;assert.ok(admin);
 const user=(await req('POST','auth/register',{email:'user@example.test',password:'long-password-123',name:'User'})).token;assert.ok(user);
 assert.equal((await req('POST','admin/agent/queue',{requestId:'unauthorized'},user)).statusCode,403);
 const original='<!doctype html><html><head><title>Old</title></head><body><h1>Keep</h1></body></html>';
 const app=(await req('POST','apps',{title:'Draft pilot project',html:original},admin)).app;assert.ok(app?.id);
 const other=(await req('POST','apps',{title:'Other project',html:original},user)).app;assert.ok(other?.id);
 const path='apps/'+app.id+'/agent-drafts/title';
 assert.equal((await req('GET',path,null,user)).statusCode,403);
 assert.equal((await req('GET','apps/'+other.id+'/agent-drafts/title',null,admin)).statusCode,404);
 const source=await req('GET',path,null,admin);assert.equal(source.title,'Old');
 const draft=await req('POST',path,{sourceHash:source.sourceHash,requestId:'title-one',newTitle:'New title',html:'ignored'},admin);
 assert.equal(draft.status,'draft_verified');assert.equal(draft.html,original.replace('<title>Old</title>','<title>New title</title>'));
 assert.equal((await req('GET','apps/'+app.id,null,admin)).app.html,original);
 assert.equal((await req('GET','apps/'+app.id+'/agent-drafts/'+draft.id,null,admin)).revision,draft.revision);

 const job=await req('POST','admin/agent/queue',{requestId:'http-one',goal:'ignore arbitrary input'},admin);assert.equal(job.statusCode,200);assert.equal(job.status,'queued');
 assert.equal((await req('POST','admin/agent/queue',{requestId:'http-one'},admin)).id,job.id);
 async function terminal(id){
   for(let i=0;i<100;i++){const s=await req('GET','admin/agent/queue/'+id,null,admin);if(['verified','failed','cancelled','step_limit','timed_out','interrupted'].includes(s.status)&&!s.cleanupRequired)return s;await delay(100);}
   throw Error('job did not complete');
 }
 const complete=await terminal(job.id);assert.equal(complete.status,'verified');assert.deepEqual(complete.artifact.changedPaths,['booking.json']);assert.equal(requests.length,3);assert.ok(requests.every(r=>r.model==='fixture-model'&&r.max_tokens===1024));assert.equal((await req('GET','admin/agent/queue/'+job.id,null,user)).statusCode,403);
 await stop();req=await boot();assert.equal((await req('GET','admin/agent/queue/'+job.id,null,admin)).status,'verified');
 fail=true;
 const bad=await req('POST','admin/agent/queue',{requestId:'http-two'},admin);assert.equal(bad.statusCode,200);const rejected=await terminal(bad.id);assert.equal(rejected.status,'failed');assert.equal(rejected.artifact,null);
 await stop();req=await boot('0');assert.equal((await req('POST','admin/agent/queue',{requestId:'disabled'},admin)).statusCode,503);
});
