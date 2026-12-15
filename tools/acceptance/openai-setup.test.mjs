import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync, statSync, existsSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root=fileURLToPath(new URL("../../",import.meta.url));
const read=path=>readFileSync(join(root,path),"utf8");
function configBlock(file,nextStep){
  const source=read(file), start=source.indexOf('if [ ! -f "$ENVF" ]; then'), end=source.indexOf('\nsay "'+nextStep,start);
  assert.ok(start>0&&end>start,"configuration-only section is present");
  return source.slice(start,end);
}
const apiBlock=configBlock("deploy/setup-api.sh","5/8");
const devBlock=configBlock("deploy/setup-dev.sh","4/8");

function dryRun(t,{key="sk-proj-isolated-setup-123456789",existing,prod,dev=false}={}){
  const dir=mkdtempSync(join(tmpdir(),"gitmapp-setup-dry-run-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const file=join(dir,"api.env");
  if(existing!==undefined)writeFileSync(file,existing,{mode:0o640});
  const prodFile=join(dir,"fake-production.env");
  if(prod!==undefined)writeFileSync(prodFile,prod,{mode:0o600});
  // Only the configuration block runs. No git, network, systemd, nginx or VPS commands.
  const script=`set -euo pipefail
ENVF="$SETUP_TEST_ENV"
PROD_ENV="$SETUP_TEST_PROD"
DATA="$SETUP_TEST_DATA"
PORT=8787
fail(){ printf '%s\\n' "$*" >&2; exit 1; }
ask(){ printf '%s\\n' 'owner@example.test'; }
asks(){
  case "$1" in
    *OpenAI*) printf '%s\\n' "$SETUP_TEST_KEY" ;;
    *) printf '%s\\n' '' ;;
  esac
}
${dev?devBlock:apiBlock}`;
  const result=spawnSync("bash",[],{input:script,encoding:"utf8",env:{PATH:process.env.PATH,SETUP_TEST_ENV:file,SETUP_TEST_PROD:prodFile,SETUP_TEST_DATA:join(dir,"data"),SETUP_TEST_KEY:key}});
  return {...result,file,content:existsSync(file)?readFileSync(file,"utf8"):null};
}

test("installation scripts parse without executing deployment commands",()=>{
  const scripts=["deploy/setup-api.sh","deploy/setup-dev.sh","deploy/setup-vps.sh","deploy/bin/gitmapp-dev-reset","deploy/bin/gitmapp-dev-update","deploy/bin/gitmapp-ortam","scripts/setup-hostinger-vps.sh"];
  for(const script of scripts)execFileSync("bash",["-n",join(root,script)],{stdio:"pipe"});
});

test("a new API setup writes only direct OpenAI defaults and a private env file",t=>{
  const key="sk-proj-isolated-setup-123456789",run=dryRun(t,{key});
  assert.equal(run.status,0,run.stderr);
  for(const line of ["NODE_ENV=production","OPENAI_API_KEY="+key,"AI_BASE=https://api.openai.com/v1","AI_MODEL=","AI_MODELS=","AI_FALLBACKS=","AI_PROFILE_AUTO=0","DOT_REALTIME_MODEL=gpt-realtime-2.1","TTS_MODEL=gpt-4o-mini-tts","TTS_VOICE=nova"])
    assert.ok(run.content.split("\n").includes(line),line.split("=")[0]);
  assert.doesNotMatch(run.content,/^AI_KEY=|router\.hostinger|ANTHROPIC_API_KEY|GEMINI_API_KEY|CHATGPT_PLAN/m);
  assert.equal(statSync(run.file).mode&0o777,0o600);
  assert.ok(!run.stdout.includes(key)&&!run.stderr.includes(key),"credentials are not printed");
});

test("an empty key leaves AI unconfigured without blocking installation",t=>{
  const run=dryRun(t,{key:""});assert.equal(run.status,0,run.stderr);
  assert.match(run.content,/^OPENAI_API_KEY=$/m);assert.doesNotMatch(run.content,/^AI_KEY=/m);
});

test("foreign or malformed keys are rejected before a configuration file exists",t=>{
  const keys=[...['sk-hstgr-','sk-ant-','sk-or-','sk-lms-','lms-sk-','lms_','AIza','gsk_'].map(prefix=>prefix+'isolated-123456789'),"sk-space bad","sk-short","sk-line\nbreak"];
  for(const key of keys){
    const run=dryRun(t,{key});assert.equal(run.status,1);assert.equal(run.content,null);
    assert.ok(!run.stdout.includes(key)&&!run.stderr.includes(key),"rejected key remains private");
  }
});

test("re-running setup preserves an existing env byte-for-byte and keeps its permissions",t=>{
  const existing="# existing configuration\nAI_BASE=https://legacy.example.test\nAI_KEY=synthetic-retained-value\n";
  const run=dryRun(t,{existing,key:"sk-hstgr-rejected-if-prompted"});
  assert.equal(run.status,0,run.stderr);assert.equal(run.content,existing);
  assert.equal(statSync(run.file).mode&0o777,0o640);
});

test("new dev setup copies only the explicitly chosen OpenAI credential and cannot activate a legacy endpoint",t=>{
  const prod=["OPENAI_API_KEY=sk-proj-synthetic-shared-123456789","AI_KEY=synthetic-old-router-value","AI_BASE=https://router.hostinger.com/v1","AI_FALLBACKS=anthropic,openrouter","AI_PROFILE_AUTO=1","ANTHROPIC_API_KEY=synthetic-anthropic","GEMINI_API_KEY=synthetic-gemini","TTS_API_KEY=synthetic-other-account","TTS_BASE=https://legacy.example.test","CHATGPT_PLAN_CLIENT_SECRET=synthetic-oauth","NODE_ENV=test","STRIPE_SECRET_KEY=synthetic-payment"].join("\n");
  const run=dryRun(t,{prod,dev:true});assert.equal(run.status,0,run.stderr);
  assert.match(run.content,/^OPENAI_API_KEY=sk-proj-synthetic-shared-123456789$/m);
  assert.match(run.content,/^NODE_ENV=production$/m);assert.match(run.content,/^AI_BASE=https:\/\/api\.openai\.com\/v1$/m);
  assert.match(run.content,/^TTS_BASE=https:\/\/api\.openai\.com\/v1$/m);
  assert.doesNotMatch(run.content,/^(AI_KEY|ANTHROPIC_API_KEY|GEMINI_API_KEY|TTS_API_KEY|CHATGPT_PLAN_CLIENT_SECRET|STRIPE_SECRET_KEY)=/m);
  assert.doesNotMatch(run.content,/legacy\.example|router\.hostinger|^NODE_ENV=test$/m);
  assert.equal(statSync(run.file).mode&0o777,0o600);
});

test("existing dev settings also remain unchanged",t=>{
  const existing="OPENAI_API_KEY=synthetic-separate-dev-account\nAI_MODEL=gpt-5.4-mini\n";
  const run=dryRun(t,{existing,prod:"OPENAI_API_KEY=synthetic-production-account\n",dev:true});
  assert.equal(run.status,0,run.stderr);assert.equal(run.content,existing);
});
