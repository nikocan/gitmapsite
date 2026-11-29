import {randomUUID,createHash} from 'node:crypto';
import {createQualityGate,snapshotDigest} from './agent-quality.mjs';
const hash=s=>createHash('sha256').update(s).digest('hex');
const validId=s=>typeof s==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(s);
const validTitle=s=>typeof s==='string'&&s.trim().length>0&&s.length<=160&&s.isWellFormed()&&!/[\x00-\x1f\x7f]/.test(s);
const escape=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
// Intentionally narrow parser: only a literal title in a conventional head,
// preceded by whitespace/comments/meta/link. Unsupported layouts fail closed.
// Attribute quoting is parsed, not interpolated from the user.
const attrs=String.raw`(?:\s+[A-Za-z_:][A-Za-z0-9_:.-]*(?:\s*=\s*(?:"[^"<>]*"|\x27[^\x27<>]*\x27|[^\s"\x27=<>\x60]+))?)*\s*`;
const start=new RegExp('^\\s*(?:<!doctype\\s+html\\s*>\\s*)?(?:<html'+attrs+'>\\s*)?<head'+attrs+'>','i');
const item=new RegExp('^(?:\\s+|<!--(?:(?!-->)[\\s\\S])*-->|<(?:meta|link)'+attrs+'/?>)','i');
function titleRange(html){
  if(typeof html!=='string'||Buffer.byteLength(html)>256000||!html.isWellFormed()||html.includes('\0'))throw Error('unsupported_source');
  const opening=html.slice(0,16384).match(start);if(!opening)throw Error('unsupported_head');
  let at=opening[0].length;
  // Bounded scanning; no script, style, template, or arbitrary markup before title.
  for(let n=0;n<100;n++){const m=html.slice(at,Math.min(at+4096,16384)).match(item);if(!m)break;at+=m[0].length;}
  const t=html.slice(at).match(/^<title\s*>([^<>]{1,1000})<\/title\s*>/i);
  if(!t)throw Error('unsupported_title');
  const headEnd=html.toLowerCase().indexOf('</head',at+t[0].length);
  if(headEnd<0||/<title(?:\s|>)/i.test(html.slice(at+t[0].length,headEnd)))throw Error('ambiguous_title');
  const offset=at+t[0].indexOf('>')+1,raw=t[1];
  const decoded=raw.replace(/&(amp|lt|gt|quot|#39);/g,(_,x)=>({amp:'&',lt:'<',gt:'>',quot:'"','#39':"'"})[x]);
  if(/&(?:#|[a-z])/i.test(raw.replace(/&(amp|lt|gt|quot|#39);/g,'')))throw Error('unsupported_title_entity');
  return {offset,raw,title:decoded};
}
export function prepareTitleEdit(html,newTitle){
  if(!validTitle(newTitle))throw Error('invalid_title');
  const t=titleRange(html),next=escape(newTitle);
  if(t.title===newTitle)throw Error('no_change');
  return {oldTitle:t.title,newTitle,html:html.slice(0,t.offset)+next+html.slice(t.offset+t.raw.length)};
}
// Actual stored project source, never caller-provided HTML. No external model
// call, HTML execution, app update, remote write, or deployment.
export function createProjectDrafts(db,{now=Date.now}={}){
  db.exec("CREATE TABLE IF NOT EXISTS agent_project_drafts(id TEXT PRIMARY KEY,project_id TEXT NOT NULL REFERENCES apps(id) ON DELETE CASCADE,owner_id TEXT NOT NULL,request_id TEXT NOT NULL,source_hash TEXT NOT NULL,new_title TEXT NOT NULL,revision TEXT NOT NULL,report TEXT NOT NULL,created INTEGER NOT NULL,UNIQUE(owner_id,project_id,request_id))");
  const q=s=>db.prepare(s);
  const app=(owner,project)=>q('SELECT id,html FROM apps WHERE id=? AND owner_id=?').get(project,owner);
  const existing=(owner,project,requestId)=>q('SELECT * FROM agent_project_drafts WHERE owner_id=? AND project_id=? AND request_id=?').get(owner,project,requestId);
  function inspect(owner,project){
    const a=app(owner,project);if(!a)return null;
    return {sourceHash:hash(a.html),title:titleRange(a.html).title};
  }
  function expose(r,a){
    if(!r||!a)return null;
    const base={id:r.id,sourceHash:r.source_hash,newTitle:r.new_title,revision:r.revision,created:r.created,published:false};
    if(hash(a.html)!==r.source_hash)return {...base,status:'stale'};
    const patch=prepareTitleEdit(a.html,r.new_title);
    const report=JSON.parse(r.report);
    if(snapshotDigest([{path:'index.html',content:patch.html}])!==r.revision||report.revision!==r.revision||report.ok!==true)throw Error('invalid_artifact');
    return {...base,status:'draft_verified',oldTitle:patch.oldTitle,checks:report.checks,html:patch.html};
  }
  async function prepare({owner,project,requestId,sourceHash,newTitle}){
    if(!validId(owner)||!validId(project)||!validId(requestId)||!/^[a-f0-9]{64}$/.test(sourceHash)||!validTitle(newTitle))throw Error('invalid_draft_request');
    const a=app(owner,project);if(!a)throw Error('project_not_found');
    const prior=existing(owner,project,requestId);
    if(prior){if(prior.source_hash!==sourceHash||prior.new_title!==newTitle)throw Error('request_conflict');return expose(prior,a);}
    if(hash(a.html)!==sourceHash)throw Error('source_changed');
    const patch=prepareTitleEdit(a.html,newTitle);
    const baseline=[{path:'index.html',content:a.html}],candidate=[{path:'index.html',content:patch.html}];
    const gate=createQualityGate({baseline,allowedPaths:['index.html'],checks:[{id:'title_scope',version:'sha256:'+hash('title-scope-v1'),run:({snapshot,revision})=>{
      const current=snapshot[0]?.content,expected=prepareTitleEdit(a.html,newTitle).html;
      const ok=snapshot.length===1&&snapshot[0].path==='index.html'&&current===expected&&titleRange(current).title===newTitle;
      return {status:ok?'passed':'failed',revision,cleanupRequired:false,evidence:ok?'Only the literal HTML title changed; all remaining source bytes are unchanged.':'Title scope mismatch'};
    }}]});
    const report=await gate.evaluate(candidate);if(!report.ok)throw Error('verification_failed');
    db.exec('BEGIN IMMEDIATE');
    try{
      const latest=app(owner,project);if(!latest||hash(latest.html)!==sourceHash)throw Error('source_changed');
      const old=existing(owner,project,requestId);
      if(old&&(old.source_hash!==sourceHash||old.new_title!==newTitle))throw Error('request_conflict');
      if(!old){
        if(q('SELECT COUNT(*) n FROM agent_project_drafts WHERE owner_id=? AND project_id=?').get(owner,project).n>=50)throw Error('draft_limit');
        q('INSERT INTO agent_project_drafts VALUES(?,?,?,?,?,?,?,?,?)').run(randomUUID(),project,owner,requestId,sourceHash,newTitle,report.revision,JSON.stringify(report),now());
      }
      const result=expose(existing(owner,project,requestId),latest);db.exec('COMMIT');return result;
    }catch(e){db.exec('ROLLBACK');throw e;}
  }
  function get(owner,project,id){return expose(q('SELECT * FROM agent_project_drafts WHERE owner_id=? AND project_id=? AND id=?').get(owner,project,id),app(owner,project));}
  return {inspect,prepare,get};
}
export function registerProjectDrafts({db,route,need,isAdmin,enabled}){
  const store=createProjectDrafts(db);
  const scope=({user,params})=>{need(isAdmin(user),403,'Yetkisiz');need(enabled(),503,'Proje taslak pilotu kapalı');return {owner:user.id,project:params.id};};
  const root='/api/apps/:id/agent-drafts';
  const wrap=async fn=>{try{return await fn();}catch(e){const code=e.message;if(['source_changed','request_conflict','no_change','draft_limit'].includes(code))need(false,409,'Proje değişti veya taslak oluşturulamıyor: '+code);if(code==='project_not_found')need(false,404,'Proje bulunamadı');if(['invalid_draft_request','invalid_title','unsupported_source','unsupported_head','unsupported_title','ambiguous_title','unsupported_title_entity'].includes(code))need(false,400,'Bu kaynak veya başlık pilot kapsamında değil');throw e;}};
  route('GET',root+'/title',ctx=>wrap(()=>{const s=scope(ctx),r=store.inspect(s.owner,s.project);need(r,404,'Proje bulunamadı');return r;}));
  route('POST',root+'/title',ctx=>wrap(()=>{const s=scope(ctx);return store.prepare({...s,requestId:ctx.body?.requestId,sourceHash:ctx.body?.sourceHash,newTitle:ctx.body?.newTitle});}));
  route('GET',root+'/:draftId',ctx=>wrap(()=>{const s=scope(ctx),r=store.get(s.owner,s.project,ctx.params.draftId);need(r,404,'Taslak bulunamadı');return r;}));
  return store;
}
