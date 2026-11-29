import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {spawn,execFileSync} from 'node:child_process';
import {once} from 'node:events';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {randomBytes} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import {createSkillLab,skillDigest} from './agent-skill-lab.mjs';

test('strict HTTP studio routes filter alternate catalogs, enforce administrator permissions and recheck a revoked release', {timeout:30000},async t=>{
  const dir=mkdtempSync(join(tmpdir(),'gitmapp-policy-'));
  const messages=[];
  let onModelRequest;
  let streamChunks=false;
  const html='<html><head><title>Fixture</title></head><body><h1>Görev</h1></body></html>';
  let modelResponse=html;
  const ai=http.createServer(async(req,res)=>{
    res.setHeader('Content-Type','application/json');
    if(req.url.endsWith('/models'))return res.end(JSON.stringify({data:[{id:'fixture-model'}]}));
    let data='';for await(const part of req)data+=part;
    const request=JSON.parse(data);messages.push(request.messages);
    if(streamChunks&&request.stream){
      res.setHeader('Content-Type','text/event-stream');
      res.write('data: '+JSON.stringify({choices:[{delta:{content:'EARLY-PREVIEW'},finish_reason:null}]})+'\n\n');
      await onModelRequest?.(request);
      res.end('data: '+JSON.stringify({choices:[{delta:{content:'LATE-REVOKED-OUTPUT'},finish_reason:'stop'}],usage:{total_tokens:4}})+'\n\ndata: [DONE]\n\n');
      return;
    }
    await onModelRequest?.(request);
    const response=request.messages[0].content.includes('2-5 adımlık')?'[{"baslik":"Ekle","detay":"Ekran oluştur"}]':request.messages[0].content.includes('JSON nesnesinde')?'{"color":"#123456"}':modelResponse;
    res.end(JSON.stringify({choices:[{message:{content:response},finish_reason:'stop'}],usage:{total_tokens:4}}));
  });
  ai.listen(0,'127.0.0.1');await once(ai,'listening');
  const env={...process.env,PORT:'0',DB_PATH:join(dir,'db'),ADMIN_EMAIL:'owner@example.test',SECRET:randomBytes(32).toString('hex'),
    AI_BASE:'http://127.0.0.1:'+ai.address().port+'/v1',AI_KEY:'fixture',AI_MODEL:'fixture-model',AI_MODELS:'fixture-model',
    AUTO_SKILLS:'1',AGENT_SKILL_LAB:'1',ANTHROPIC_API_KEY:'',OPENAI_API_KEY:'',OPENROUTER_API_KEY:'',DEEPSEEK_API_KEY:'',GEMINI_API_KEY:''};
  const script=fileURLToPath(new URL('./server.mjs',import.meta.url));
  const password=execFileSync(process.execPath,[script,'create-admin'],{env,encoding:'utf8'}).match(/Şifre: (\S+)/)[1];
  const child=spawn(process.execPath,[script],{env,stdio:['ignore','pipe','inherit']});
  t.after(async()=>{
    if(child.exitCode===null){const done=once(child,'exit');child.kill();await done;}
    ai.closeAllConnections();await new Promise(resolve=>ai.close(resolve));rmSync(dir,{recursive:true,force:true});
  });
  const port=(await once(child.stdout,'data'))[0].toString().match(/API :(\d+)/)[1];
  function request(path,data,token){
    return fetch('http://127.0.0.1:'+port+'/api/'+path,{method:data?'POST':'GET',
      headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:data?JSON.stringify(data):undefined});
  }
  async function call(path,data,token){
    const response=await request(path,data,token);
    return {status:response.status,data:await response.json()};
  }
  const admin=(await call('auth/login',{email:env.ADMIN_EMAIL,password})).data.token;
  const user=(await call('auth/register',{email:'reader@example.test',password:'long-password-123',name:'Reader'})).data.token;
  assert.ok(admin&&user);
  for(const path of ['admin/skills/import','admin/skills/import/scan','admin/skills/hunt','admin/skills/plan-crm/edit','admin/skills/plan-crm/toggle','admin/skills/versions/1/test','admin/skills/versions/1/auto','admin/skills/versions/1/rollback','admin/skills/versions/1/publish'])
    assert.equal((await call(path,{},user)).status,403);
  assert.deepEqual((await call('design-skills',null,admin)).data.skills,[]);
  assert.equal((await call('design-skills',{name:'Recipe',instruction:'Recipe instructions'},admin)).status,409);
  assert.equal((await call('ai/design',{prompt:'Renk',tag:'div',skill:'Recipe'},admin)).status,409);
  const body={prompt:'CRM',tag:'div',html,businessSkillIds:['gitmapp-gt'],settings:{instructions:'CLIENT-CATALOG-TEXT',userInstructions:'USER-REQUEST-TEXT'}};
  for(const path of ['ai/plan','ai/todos','ai/review','ai/generate','ai/design']){
    const response=await call(path,body,admin);
    assert.equal(response.status,200,path+' '+JSON.stringify(response.data));
    const transcript=messages.at(-1);
    assert.doesNotMatch(JSON.stringify(transcript),/CLIENT-CATALOG-TEXT|Oracle veya SAP ürününü|YÜKLÜ BECERİLER/);
    assert.doesNotMatch(transcript[0].content,/USER-REQUEST-TEXT/);
    assert.match(JSON.stringify(transcript.slice(1)),/USER-REQUEST-TEXT/);
  }
  const db=new DatabaseSync(env.DB_PATH);t.after(()=>db.close());
  const lab=createSkillLab(db),id='plan-crm';
  const candidate='Reviewed CRM guidance fixture. Validate the customer account before each approved operation.';
  const version=(await call('admin/skills/'+id+'/edit',{body:candidate},admin)).data.version;
  const input=lab.subject(version),suite=skillDigest('trusted suite');
  const review={candidateHash:skillDigest(candidate),manifestHash:input.manifestHash,security:true,scopePreserved:true,licenseVerified:true,origin:'internal'};
  const cases=[1,2,3].map(i=>({id:'http'+i,suite,candidateHash:review.candidateHash,baselineHash:skillDigest(input.baseline),
    heldOut:true,requiredPassed:true,securityPassed:true,baseline:75,candidate:80,withoutSkill:70,baselineCost:1,candidateCost:1}));
  const forged={versionId:version,suite,review,cases,security:true,approved:true,reviewed:true};
  assert.equal((await call('admin/skills/versions/'+version+'/publish',forged,admin)).status,409);
  const pending=await call('admin/skills/versions/'+version+'/auto',forged,admin);
  assert.equal(pending.status,200);assert.equal(pending.data.promoted,false);assert.equal(pending.data.awaitingReview,true);
  assert.equal((await call('admin/skills/versions/'+version+'/test',forged,admin)).status,409);
  assert.equal((await call('admin/skills/versions/'+version+'/review',forged,admin)).status,404);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM agent_skill_reviews').get().n,0);
  const forgedLoad=await call('ai/generate',{prompt:'CRM',...forged,
    trustedVersions:[{id,version:2,sha256:review.candidateHash}],
    settings:{skills:[id],instructions:'CLIENT-CATALOG-TEXT',review,skillEvidence:forged}},admin);
  assert.equal(forgedLoad.status,200);assert.equal(forgedLoad.data.skills,undefined);
  assert.doesNotMatch(JSON.stringify(messages.at(-1)),/Reviewed CRM guidance|CLIENT-CATALOG-TEXT/);
  assert.equal(lab.record({versionId:version,suite,review,cases}).ok,true);
  assert.equal((await call('admin/skills/versions/'+version+'/publish',{},admin)).status,200);
  const generated=await call('ai/generate',{prompt:'CRM'},admin);
  assert.equal(generated.status,200);assert.deepEqual(generated.data.skills.map(s=>s.id),[id]);
  assert.doesNotMatch(messages.at(-1)[0].content,/Reviewed CRM guidance/);
  assert.match(JSON.stringify(messages.at(-1).slice(1)),/Reviewed CRM guidance/);
  // An upstream request may already have received the prompt. Its late result
  // cannot be accepted once the local administrator revokes the release.
  onModelRequest=()=>lab.revoke(version);
  assert.equal((await call('ai/generate',{prompt:'CRM'},admin)).status,409);
  onModelRequest=undefined;
  assert.equal((await call('admin/skills/versions/'+version+'/rollback',{},admin)).status,200);
  const after=await call('ai/generate',{prompt:'CRM',settings:{skills:[id]}},admin);
  assert.equal(after.status,200);assert.equal(after.data.skills,undefined);
  assert.doesNotMatch(JSON.stringify(messages.at(-1)),/Reviewed CRM guidance/);

  async function publishFresh(label){
    const body=candidate+' '+label;
    const edit=await call('admin/skills/'+id+'/edit',{body},admin);assert.equal(edit.status,200);
    const version=edit.data.version,input=lab.subject(version);
    const review={candidateHash:skillDigest(body),manifestHash:input.manifestHash,security:true,scopePreserved:true,licenseVerified:true,origin:'internal'};
    const cases=[1,2,3].map(i=>({id:'race'+i,suite,candidateHash:review.candidateHash,baselineHash:skillDigest(input.baseline),
      heldOut:true,requiredPassed:true,securityPassed:true,baseline:input.baseline?75:70,candidate:80,withoutSkill:70,baselineCost:1,candidateCost:1}));
    assert.equal(lab.record({versionId:version,suite,review,cases}).ok,true);
    assert.equal((await call('admin/skills/versions/'+version+'/publish',{},admin)).status,200);
    return version;
  }
  function pauseModel(){
    let arrived,release;
    const started=new Promise(resolve=>arrived=resolve),hold=new Promise(resolve=>release=resolve);
    onModelRequest=async()=>{arrived();await hold;};
    return {started,release:()=>{onModelRequest=undefined;release();}};
  }
  for(const mode of ['json','stream','job'])await t.test('rollback during '+mode+' generation rejects output and leaves project unchanged',async()=>{
    const version=await publishFresh(mode),pause=pauseModel();
    const app=(await call('apps',{title:'Protected fixture',html},admin)).data.app;
    await call('apps/'+app.id+'/git',null,admin);
    const branch=(await call('apps/'+app.id+'/git/branch?name=main',null,admin)).data;
    const jobId='policy'+mode+'123456789012345';
    const before=db.prepare('SELECT COUNT(*) n FROM usage').get().n;
    const output=request('ai/generate',{prompt:'CRM',stream:mode!=='json',job:mode==='job',jobId,
      commit:{appId:app.id,source:'gitmapp',branch:'main',head:branch.head,message:'Guarded generation'}},admin);
    await pause.started;
    assert.equal((await call('admin/skills/versions/'+version+'/rollback',{},admin)).status,200);
    pause.release();
    const response=await output;
    if(mode==='json'){
      assert.equal(response.status,409);const result=await response.json();assert.equal(result.html,undefined);
    }else{
      const events=(await response.text()).split('\n').filter(line=>line.startsWith('data: ')).map(line=>JSON.parse(line.slice(6)));
      assert.ok(events.some(e=>e.t==='error'&&e.status===409));assert.ok(!events.some(e=>e.t==='done'||e.t==='delta'));
    }
    assert.equal(db.prepare('SELECT COUNT(*) n FROM usage').get().n,before,'rejected result is not charged');
    assert.equal(db.prepare('SELECT html FROM apps WHERE id=?').get(app.id).html,html);
    assert.equal((await call('apps/'+app.id+'/git/branch?name=main',null,admin)).data.head,branch.head);
    if(mode==='job'){
      const saved=db.prepare('SELECT status,html FROM job_commits WHERE job_id=?').get(jobId);
      assert.equal(saved.status,'dropped');assert.equal(saved.html,null);
      const replay=await request('ai/jobs/'+jobId+'/stream',null,admin);
      assert.doesNotMatch(await replay.text(),/"t":"done"|"t":"delta"|<html>/);
    }
  });
  await t.test('revocation after an SSE preview prevents later chunks and final output',async()=>{
    const version=await publishFresh('partial stream'),pause=pauseModel();streamChunks=true;
    const pending=request('ai/generate',{prompt:'CRM',stream:true},admin);
    await pause.started;
    const response=await pending,reader=response.body.getReader(),decoder=new TextDecoder();let output='';
    while(!output.includes('EARLY-PREVIEW')){const part=await reader.read();assert.equal(part.done,false);output+=decoder.decode(part.value);}
    assert.equal((await call('admin/skills/versions/'+version+'/rollback',{},admin)).status,200);
    pause.release();streamChunks=false;
    while(true){const part=await reader.read();if(part.done)break;output+=decoder.decode(part.value);}
    assert.match(output,/"t":"error"/);assert.match(output,/"status":409/);
    assert.doesNotMatch(output,/LATE-REVOKED-OUTPUT|"t":"done"/);
  });
  await t.test('rollback while the syntax repair model is pending rejects its late result',async()=>{
    const version=await publishFresh('repair race');let calls=0,arrived,release;
    const repairing=new Promise(resolve=>arrived=resolve),hold=new Promise(resolve=>release=resolve);
    onModelRequest=async()=>{
      calls++;
      if(calls===1)modelResponse=html.replace('</body>','<script>if(</script></body>');
      else {modelResponse=html;arrived();await hold;}
    };
    const before=db.prepare('SELECT COUNT(*) n FROM usage').get().n;
    const result=call('ai/generate',{prompt:'CRM'},admin);
    await repairing;
    assert.equal((await call('admin/skills/versions/'+version+'/rollback',{},admin)).status,200);
    onModelRequest=undefined;release();
    const response=await result;assert.equal(response.status,409);assert.equal(response.data.html,undefined);assert.equal(calls,2);
    assert.equal(db.prepare('SELECT COUNT(*) n FROM usage').get().n,before);
    assert.equal(db.prepare('SELECT outcome FROM skill_runs ORDER BY id DESC LIMIT 1').get().outcome,null);
  });
  await t.test('an orphaned commit job ID cannot attach a new generation to its empty receipt',async()=>{
    await publishFresh('orphan job collision');
    modelResponse=html.replace('</body>','<p>'+('approved output '.repeat(30))+'</p></body>');
    const app=(await call('apps',{title:'Orphan receipt fixture',html},admin)).data.app;
    await call('apps/'+app.id+'/git',null,admin);
    const branch=(await call('apps/'+app.id+'/git/branch?name=main',null,admin)).data;
    const jobId='policyorphan1234567890',owner=db.prepare('SELECT owner_id FROM apps WHERE id=?').get(app.id).owner_id;
    db.prepare("INSERT INTO job_commits(job_id,user_id,app_id,source,branch,base_head,message,status,skill_evidence,created,updated) VALUES(?,?,?,'gitmapp','main',?,'Interrupted job','dropped','[]',1,1)")
      .run(jobId,owner,app.id,branch.head);
    const response=await request('ai/generate',{prompt:'CRM',stream:true,job:true,jobId,
      commit:{appId:app.id,source:'gitmapp',branch:'main',head:branch.head,message:'New reviewed job'}},admin);
    const events=(await response.text()).split('\n').filter(line=>line.startsWith('data: ')).map(line=>JSON.parse(line.slice(6)));
    const started=events.find(e=>e.t==='job'),done=events.find(e=>e.t==='done');
    assert.ok(started&&done);assert.notEqual(started.id,jobId);assert.equal(done.commit.status,'saved');
    const original=db.prepare('SELECT status,html,skill_evidence FROM job_commits WHERE job_id=?').get(jobId);
    assert.equal(original.status,'dropped');assert.equal(original.html,null);assert.equal(original.skill_evidence,'[]');
    const saved=db.prepare('SELECT skill_evidence FROM job_commits WHERE job_id=?').get(started.id);
    assert.equal(lab.acceptsEvidence(JSON.parse(saved.skill_evidence)),true);
    assert.ok(JSON.parse(saved.skill_evidence).some(row=>row.id===id));
  });
});
