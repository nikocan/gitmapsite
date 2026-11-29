import { createHash } from 'node:crypto';
import { snapshotDigest } from './agent-quality.mjs';
const sha = s => typeof s === 'string' && /^[a-f0-9]{40}$/.test(s);
const digest = s => createHash('sha256').update(s).digest('hex');
const gitBlob = s => createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex');
const id = s => typeof s === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(s);
const repoOK = s => typeof s === 'string' &&  /^[A-Za-z0-9-]+\/[A-Za-z0-9_.-]+$/.test(s) && !['.','..'].includes(s.split('/')[1]);
const branchOK = s => typeof s === 'string' && s.length <= 160 && s.split('/').every(p => /^[A-Za-z0-9_-][A-Za-z0-9_.-]*$/.test(p) && !p.endsWith('.lock') && !p.endsWith('.') && !p.includes('..'));
const fail = status => ({status});
const byPath = a => new Map(a.map(f => [f.path,f.content]));
const compare = (a,b) => [...new Set([...a.keys(),...b.keys()])].filter(p=>a.get(p)!==b.get(p)).sort();

// Internal API only. Binding, approval, quality report and snapshots must be
// obtained from trusted server state, never passed through from the client.
// This module never moves an existing ref or merges/deploys anything.
export function createAgentVersions(db) {
  db.exec("CREATE TABLE IF NOT EXISTS agent_version_intents (\n    id TEXT PRIMARY KEY, owner TEXT NOT NULL, project TEXT NOT NULL, repo TEXT NOT NULL,\n    source_branch TEXT NOT NULL, base_sha TEXT NOT NULL, revision TEXT NOT NULL,\n    baseline_hash TEXT NOT NULL, suite_hash TEXT NOT NULL, review_branch TEXT NOT NULL,\n    commit_sha TEXT, UNIQUE(repo,review_branch))");
  const q=s=>db.prepare(s);
  const get=(owner,job)=>q('SELECT * FROM agent_version_intents WHERE owner=? AND id=?').get(owner,job);
  function stage({binding,job,baseline,candidate,report}) {
    if(!id(job)||!id(binding?.owner)||!id(binding?.project)||!repoOK(binding?.repo)||!branchOK(binding?.branch)||!sha(binding?.head))throw Error('invalid_binding');
    const baselineHash=snapshotDigest(baseline),revision=snapshotDigest(candidate);
    const changed=compare(byPath(baseline),byPath(candidate));
    if(report?.ok!==true||report.status!=='verified'||report.requiresWorkerCleanup||report.baselineHash!==baselineHash||report.revision!==revision||!/^[a-f0-9]{64}$/.test(report.suiteHash)||!Array.isArray(report.checks)||!report.checks.length||report.checks.some(c=>c.status!=='passed')||!Array.isArray(report.evidence)||!report.evidence.length||!changed.length||JSON.stringify(report.changedPaths)!==JSON.stringify(changed))throw Error('verification_required');
    const review='gitmapp/agent-'+digest(JSON.stringify([binding.owner,binding.project,job])).slice(0,32);
    const fields=[job,binding.owner,binding.project,binding.repo,binding.branch,binding.head,revision,baselineHash,report.suiteHash,review];
    q('INSERT OR IGNORE INTO agent_version_intents(id,owner,project,repo,source_branch,base_sha,revision,baseline_hash,suite_hash,review_branch) VALUES(?,?,?,?,?,?,?,?,?,?)').run(...fields);
    const row=get(binding.owner,job);
    if(!row||JSON.stringify([row.id,row.owner,row.project,row.repo,row.source_branch,row.base_sha,row.revision,row.baseline_hash,row.suite_hash,row.review_branch])!==JSON.stringify(fields))throw Error('intent_conflict');
    return {job,reviewBranch:review,revision};
  }
  async function save({binding,job,baseline,candidate,remote}) {
    const r=get(binding?.owner,job);
    if(!r||r.project!==binding.project||r.repo!==binding.repo||r.source_branch!==binding.branch||r.base_sha!==binding.head)return fail('binding_changed');
    if(snapshotDigest(baseline)!==r.baseline_hash||snapshotDigest(candidate)!==r.revision)return fail('revision_changed');
    let prepared=r.commit_sha;
    const confirm=async()=>{
      const found=await remote.readRef(r.repo,r.review_branch);
      if(found===null)return null;
      if(found!==prepared||!sha(prepared))return fail('review_branch_conflict');
      return {status:await remote.readRef(r.repo,r.source_branch)===r.base_sha?'saved_for_review':'saved_needs_rebase',branch:r.review_branch,commit:prepared};
    };
    try {
      const existing=await confirm();if(existing)return existing;
      if(await remote.readRef(r.repo,r.source_branch)!==r.base_sha)return fail('source_changed');
      if(!prepared){
        const parent=await remote.readCommit(r.repo,r.base_sha);
        if(!sha(parent?.tree))return fail('invalid_remote_commit');
        const tree=await remote.readTree(r.repo,parent.tree);
        if(tree?.truncated!==false||!Array.isArray(tree.entries))return fail('incomplete_remote_tree');
        const entries=new Map(tree.entries.map(e=>[e.path,e]));
        const before=byPath(baseline),after=byPath(candidate);
        // Verify every exported source file against the precise remote baseline.
        for(const [path,content] of before){const e=entries.get(path);if(e?.type!=='blob'||!['100644','100755'].includes(e.mode)||e.sha!==gitBlob(content))return fail('baseline_mismatch');}
        const changes=[];
        for(const path of compare(before,after)){
          if(!before.has(path)){
            if(entries.has(path)||[...entries].some(([p,e])=>p.toLowerCase()===path.toLowerCase()||p.toLowerCase().startsWith(path.toLowerCase()+'/')||(e.type!=='tree'&&path.toLowerCase().startsWith(p.toLowerCase()+'/'))))return fail('path_conflict');
          }
          const mode=entries.get(path)?.mode||'100644';
          changes.push(after.has(path)?{path,mode,type:'blob',content:after.get(path)}:{path,mode,type:'blob',sha:null});
        }
        const next=await remote.createTree(r.repo,parent.tree,changes);
        if(!sha(next)||next===parent.tree)return fail('invalid_candidate_tree');
        const commit=await remote.createCommit(r.repo,{tree:next,parent:r.base_sha,message:'Gitmapp verified agent change '+r.id});
        if(!sha(commit))return fail('invalid_candidate_commit');
        q('UPDATE agent_version_intents SET commit_sha=? WHERE id=? AND owner=? AND commit_sha IS NULL').run(commit,r.id,r.owner);
        prepared=get(r.owner,r.id).commit_sha;
      }
      if(await remote.readRef(r.repo,r.source_branch)!==r.base_sha)return fail('source_changed');
      // Create only: if another worker created the ref, verify exact SHA.
      await remote.createRef(r.repo,r.review_branch,prepared);
      return await confirm()||fail('remote_unconfirmed');
    }catch{
      // Ambiguous remote writes are reconciled by reading the exact ref, never
      // by trusting a commit-message marker or overwriting an existing ref.
      try{return await confirm()||fail('remote_unconfirmed');}catch{return fail('remote_unconfirmed');}
    }
  }
  return {stage,save};
}

// Trusted GitHub request adapter. request(method,path,body) returns {ok,status,data}.
export function githubVersionRemote(request){
  const enc=s=>s.split('/').map(encodeURIComponent).join('/');
  const api=async(method,path,body)=>{const r=await request(method,path,body);if(!r?.ok)throw Error('github_request_failed');return r.data;};
  const root=repo=>'/repos/'+enc(repo)+'/git';
  return {
    async readRef(repo,branch){const r=await request('GET',root(repo)+'/ref/heads/'+enc(branch));if(r?.status===404)return null;if(!r?.ok||!sha(r.data?.object?.sha))throw Error('github_ref_failed');return r.data.object.sha;},
    async readCommit(repo,commit){const r=await api('GET',root(repo)+'/commits/'+commit);return {tree:r.tree?.sha};},
    async readTree(repo,tree){const r=await api('GET',root(repo)+'/trees/'+tree+'?recursive=1');return {entries:r.tree,truncated:r.truncated};},
    async createTree(repo,base,tree){return (await api('POST',root(repo)+'/trees',{base_tree:base,tree})).sha;},
    async createCommit(repo,{tree,parent,message}){return (await api('POST',root(repo)+'/commits',{tree,parents:[parent],message})).sha;},
    async createRef(repo,branch,commit){await api('POST',root(repo)+'/refs',{ref:'refs/heads/'+branch,sha:commit});}
  };
}

// Prepare a revert candidate, not a reset. Later overlapping changes are
// conflicts. The returned candidate still requires a fresh quality report.
export function prepareAgentRevert({before,after,current}) {
  snapshotDigest(before);snapshotDigest(after);snapshotDigest(current);
  const a=byPath(before),b=byPath(after),c=byPath(current),paths=compare(a,b);
  if(!paths.length)return fail('no_change');
  if(paths.some(p=>b.get(p)!==c.get(p)))return fail('revert_conflict');
  for(const p of paths){if(a.has(p))c.set(p,a.get(p));else c.delete(p);}
  const candidate=[...c].map(([path,content])=>({path,content}));
  snapshotDigest(candidate);return {status:'candidate',candidate,changedPaths:paths};
}
