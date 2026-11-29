import { createHash } from 'node:crypto';
const hash = s => createHash('sha256').update(s).digest('hex');
const licenses = new Set(['MIT','Apache-2.0','BSD-2-Clause','BSD-3-Clause','ISC','0BSD']);
const hex = s => typeof s === 'string' && /^[a-f0-9]{64}$/.test(s);
const id = s => typeof s === 'string' && /^[a-z0-9][a-z0-9_-]{0,127}$/.test(s);
const score = s => Number.isFinite(s) && s >= 0 && s <= 100;
const sourceOK = s => typeof s === 'string' && /^https:\/\/github\.com\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+\/blob\/[a-f0-9]{40}\/[A-Za-z0-9_./-]+$/.test(s) && !s.split('/').some(p=>p==='..');
// Only a trusted server-side evaluator/reviewer may submit receipts. Never accept
// these results from a model, external README, or user-controlled API body.
export function evaluateSkill({baseline,candidate,suite,review,cases}={}) {
  if(typeof baseline!=='string'||typeof candidate!=='string'||!baseline.trim()||!candidate.trim()||candidate.length>8000||!hex(suite))throw Error('invalid_evaluation');
  const baselineHash=hash(baseline),candidateHash=hash(candidate);
  const reject=reason=>({ok:false,reason,baselineHash,candidateHash,suite});
  if(baselineHash===candidateHash)return reject('duplicate');
  if(review?.candidateHash!==candidateHash||review.security!==true||review.licenseVerified!==true||review.scopePreserved!==true)return reject('review_required');
  if(review.origin==='external'&&(!sourceOK(review.source)||!licenses.has(review.license)))return reject('source_or_license');
  if(!['external','internal'].includes(review.origin))return reject('source_or_license');
  if(!Array.isArray(cases)||cases.length<3||cases.length>30)return reject('insufficient_cases');
  const seen=new Set();let gain=0,baseCost=0,candidateCost=0;
  for(const c of cases){
    if(!id(c?.id)||seen.has(c.id)||c.suite!==suite||c.baselineHash!==baselineHash||c.candidateHash!==candidateHash||c.heldOut!==true||!score(c.baseline)||!score(c.candidate)||!score(c.withoutSkill)||!Number.isFinite(c.baselineCost)||c.baselineCost<0||!Number.isFinite(c.candidateCost)||c.candidateCost<0)return reject('invalid_case');
    seen.add(c.id);
    if(c.securityPassed!==true||c.requiredPassed!==true||c.candidate<c.baseline||c.candidate<c.withoutSkill)return reject('regression');
    gain+=c.candidate-Math.max(c.baseline,c.withoutSkill);baseCost+=c.baselineCost;candidateCost+=c.candidateCost;
  }
  if(gain/cases.length<3)return reject('no_material_gain');
  if(candidateCost>baseCost*1.15)return reject('cost_regression');
  return {ok:true,baselineHash,candidateHash,suite,caseCount:cases.length,meanGain:gain/cases.length,baseCost,candidateCost};
}
export function createSkillLab(db){
  db.exec(`CREATE TABLE IF NOT EXISTS agent_skill_reviews (
    version_id INTEGER PRIMARY KEY REFERENCES skill_versions(id) ON DELETE CASCADE,
    skill_id TEXT NOT NULL, baseline_version INTEGER NOT NULL, baseline_hash TEXT NOT NULL,
    candidate_hash TEXT NOT NULL, suite_hash TEXT NOT NULL, report TEXT NOT NULL,
    revoked INTEGER NOT NULL DEFAULT 0)`);
  const q=s=>db.prepare(s);
  function record({versionId,suite,review,cases}){
    const v=q('SELECT * FROM skill_versions WHERE id=?').get(versionId);
    if(!v||!['aday','test'].includes(v.status))throw Error('candidate_required');
    const s=q('SELECT * FROM skills WHERE id=?').get(v.skill_id);
    if(!s||s.status!=='yayinda')throw Error('baseline_required');
    // External sources must be tied to the candidate's recorded provenance.
    if((v.source_url||['avci','ice-aktarma'].includes(v.origin))&&(review?.origin!=='external'||review.license!==v.license||!review.source?.startsWith(v.source_url+'/blob/')))return {ok:false,reason:'source_mismatch'};
    const r=evaluateSkill({baseline:s.body,candidate:v.body,suite,review,cases});
    if(r.ok)q('INSERT INTO agent_skill_reviews(version_id,skill_id,baseline_version,baseline_hash,candidate_hash,suite_hash,report) VALUES(?,?,?,?,?,?,?) ON CONFLICT(version_id) DO NOTHING').run(v.id,s.id,s.version,r.baselineHash,r.candidateHash,r.suite,JSON.stringify(r));
    return r;
  }
  function canPromote(versionId){
    const r=q('SELECT * FROM agent_skill_reviews WHERE version_id=? AND revoked=0').get(versionId),v=q('SELECT * FROM skill_versions WHERE id=?').get(versionId);
    if(!r||!v||!['aday','test'].includes(v.status)||r.skill_id!==v.skill_id||r.candidate_hash!==hash(v.body))return false;
    const s=q('SELECT * FROM skills WHERE id=?').get(v.skill_id);
    return !!s&&s.status==='yayinda'&&s.version===r.baseline_version&&hash(s.body)===r.baseline_hash;
  }
  function trustedVersions(){
    return q("SELECT s.id,s.version,s.body,r.candidate_hash FROM agent_skill_reviews r JOIN skill_versions v ON v.id=r.version_id JOIN skills s ON s.id=r.skill_id AND v.skill_id=s.id WHERE r.revoked=0 AND s.status='yayinda' AND v.status='yayinda' AND v.version=s.version").all().filter(s=>hash(s.body)===s.candidate_hash).map(s=>({id:s.id,version:s.version,sha256:s.candidate_hash}));
  }
  return {record,canPromote,trustedVersions,revoke:versionId=>q('UPDATE agent_skill_reviews SET revoked=1 WHERE version_id=?').run(versionId).changes===1};
}
