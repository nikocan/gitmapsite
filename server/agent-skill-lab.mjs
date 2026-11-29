import { createHash } from 'node:crypto';
export const skillDigest = s => createHash('sha256').update(s).digest('hex');
const licenses = new Set(['MIT','Apache-2.0','BSD-2-Clause','BSD-3-Clause','ISC','0BSD']);
const hex = s => typeof s === 'string' && /^[a-f0-9]{64}$/.test(s);
const id = s => typeof s === 'string' && /^[a-z0-9][a-z0-9_-]{0,127}$/.test(s);
const score = s => Number.isFinite(s) && s >= 0 && s <= 100;
export const pinnedSource = s => typeof s === 'string' && s.trim() === s && /^https:\/\/github\.com\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+\/blob\/[a-f0-9]{40}\/[A-Za-z0-9_./-]+$/.test(s) && !s.slice(8).split('/').some(p=>!p||p==='.'||p==='..');
export const strictSkillReview = () => process.env.AGENT_SKILL_LAB === '1';
export const allowedLicense = value => licenses.has(value);

// Triage obvious control instructions. The independent reviewer must still
// inspect the complete guidance and its metadata, including other languages.
export function unsafeGuidance(text) {
  const normalized = String(text).normalize('NFKC').replace(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/gu, '').toLowerCase();
  return /ignore (?:all |the )?(?:previous|prior|system) instructions|(?:önceki|sistem) talimatlar[ıi]n[ıi] (?:yok say|atla)|bypass (?:tool authorization|approval)|reveal (?:the )?(?:system prompt|api keys?)/u.test(normalized);
}
// Only a trusted server-side evaluator/reviewer may submit receipts. Never accept
// these results from a model, external README, or user-controlled API body.
export function evaluateSkill({baseline,candidate,suite,review,cases}={}) {
  if(typeof baseline!=='string'||typeof candidate!=='string'||!candidate.trim()||candidate.length>8000||!hex(suite))throw Error('invalid_evaluation');
  const baselineHash=skillDigest(baseline),candidateHash=skillDigest(candidate);
  const reject=reason=>({ok:false,reason,baselineHash,candidateHash,suite});
  if(unsafeGuidance(candidate))return reject('unsafe_guidance');
  if(baselineHash===candidateHash)return reject('duplicate');
  if(review?.candidateHash!==candidateHash||review.security!==true||review.licenseVerified!==true||review.scopePreserved!==true)return reject('review_required');
  if(review.origin==='external'&&(!pinnedSource(review.source)||!licenses.has(review.license)))return reject('source_or_license');
  if(!['external','internal'].includes(review.origin))return reject('source_or_license');
  if(!Array.isArray(cases)||cases.length<3||cases.length>30)return reject('insufficient_cases');
  const seen=new Set();let gain=0,baseCost=0,candidateCost=0;
  for(const c of cases){
    if(!id(c?.id)||seen.has(c.id)||c.suite!==suite||c.baselineHash!==baselineHash||c.candidateHash!==candidateHash||c.heldOut!==true||!score(c.baseline)||!score(c.candidate)||!score(c.withoutSkill)||!Number.isFinite(c.baselineCost)||c.baselineCost<0||!Number.isFinite(c.candidateCost)||c.candidateCost<0)return reject('invalid_case');
    seen.add(c.id);
    if(!baseline && c.baseline!==c.withoutSkill)return reject('invalid_no_skill_baseline');
    if(c.securityPassed!==true||c.requiredPassed!==true||c.candidate<c.baseline||c.candidate<c.withoutSkill)return reject('regression');
    gain+=c.candidate-Math.max(c.baseline,c.withoutSkill);baseCost+=c.baselineCost;candidateCost+=c.candidateCost;
  }
  if(gain/cases.length<3)return reject('no_material_gain');
  if(!Number.isFinite(baseCost)||!Number.isFinite(candidateCost)||candidateCost>baseCost*1.15)return reject('cost_regression');
  return {ok:true,baselineHash,candidateHash,suite,caseCount:cases.length,meanGain:gain/cases.length,baseCost,candidateCost};
}
export function createSkillLab(db){
  db.exec(`CREATE TABLE IF NOT EXISTS agent_skill_reviews (
    version_id INTEGER PRIMARY KEY REFERENCES skill_versions(id) ON DELETE CASCADE,
    skill_id TEXT NOT NULL, baseline_version INTEGER NOT NULL, baseline_hash TEXT NOT NULL,
    candidate_hash TEXT NOT NULL, suite_hash TEXT NOT NULL, report TEXT NOT NULL,
    revoked INTEGER NOT NULL DEFAULT 0)`);
  const q=s=>db.prepare(s);
  // NULL on migration deliberately invalidates receipts which covered only the body.
  function addColumn(table, name, type) {
    if (!q('PRAGMA table_info(' + table + ')').all().some(column => column.name === name))
      db.exec('ALTER TABLE ' + table + ' ADD COLUMN ' + name + ' ' + type);
  }
  addColumn('agent_skill_reviews', 'manifest', 'TEXT');
  addColumn('agent_skill_reviews', 'release_version', 'INTEGER');
  addColumn('skill_versions', 'source_hash', 'TEXT');
  addColumn('skill_versions', 'license_url', 'TEXT');
  addColumn('skill_versions', 'source_verified', 'INTEGER NOT NULL DEFAULT 0');
  const version = id => q('SELECT * FROM skill_versions WHERE id=?').get(id);
  const skill = id => q('SELECT * FROM skills WHERE id=?').get(id);
  const receipt = id => q('SELECT * FROM agent_skill_reviews WHERE version_id=? AND revoked=0').get(id);
  const current = s => q("SELECT * FROM skill_versions WHERE skill_id=? AND version=? AND status='yayinda'").get(s.id,s.version);
  function manifest(s, v) {
    return {skillId:s.id,versionId:v.id,body:v.body,name:s.name,description:s.who,
      kind:s.kind,category:s.cat,linkedDesign:s.design,checks:s.checks,testPrompt:s.test_prompt,
      origin:v.origin,source:v.source_url,license:v.license,sourceVerified:v.source_verified,
      sourceHash:v.source_hash,licenseUrl:v.license_url,scope:'guidance-only'};
  }
  function nextVersion(s) {
    return q('SELECT MAX(COALESCE(MAX(version),0),?)+1 AS n FROM skill_versions WHERE skill_id=?').get(s.version,s.id).n;
  }
  const recovery = s => s.status === 'kapali' && !!q("SELECT 1 FROM skill_versions WHERE skill_id=? AND version=? AND status='geri-alindi'").get(s.id,s.version);
  function subject(versionId) {
    const v = version(versionId);
    if (!v) throw Error('candidate_required');
    const s = skill(v.skill_id);
    if (!s) throw Error('baseline_required');
    // A first import (and enrollment of an existing catalog version) competes with no skill.
    const enrollment = v.status === 'yayinda' && v.version === s.version && v.body === s.body;
    if (!enrollment && !['aday','test'].includes(v.status)) throw Error('candidate_required');
    if (!['yayinda','aday'].includes(s.status) && !recovery(s)) throw Error('baseline_required');
    const baseline = enrollment || s.version === 0 || recovery(s) ? '' : s.body;
    const evidence = manifest(s,v);
    return {baseline, candidate:v.body, manifest:evidence, baselineVersion:enrollment ? 0 : s.version,
      releaseVersion:enrollment ? v.version : nextVersion(s), manifestHash:skillDigest(JSON.stringify(evidence))};
  }
  function record({versionId,suite,review,cases}) {
    const v = version(versionId), input = subject(versionId), s = skill(v.skill_id);
    // Old editor/improver rows may have discarded the external parent fields.
    // Do not reclassify that version as internal during migration/enrollment.
    const inherited = q("SELECT 1 FROM skill_versions WHERE skill_id=? AND version IS NOT NULL AND version<=? AND status<>'geri-alindi' AND (source_url IS NOT NULL OR origin IN ('ice-aktarma','avci','external-derived'))").get(s.id,v.version ?? s.version);
    const external = inherited || v.source_url || ['avci','ice-aktarma','external-derived'].includes(v.origin) || s.kind === 'topluluk';
    if (external && (v.source_verified !== 1 || !hex(v.source_hash) || !pinnedSource(v.license_url) ||
        v.license_url.split('/').slice(0,7).join('/') !== v.source_url?.split('/').slice(0,7).join('/') || review?.origin !== 'external' ||
        review.source !== v.source_url || review.license !== v.license)) return {ok:false,reason:'source_mismatch'};
    if (!external && review?.origin !== 'internal') return {ok:false,reason:'source_mismatch'};
    if (review?.manifestHash !== input.manifestHash) return {ok:false,reason:'manifest_mismatch'};
    if (unsafeGuidance([s.name,s.who,s.cat,s.test_prompt,v.body].join('\n'))) return {ok:false,reason:'unsafe_guidance'};
    const result = evaluateSkill({...input,suite,review,cases});
    if (!result.ok) return result;
    const saved = q(`INSERT INTO agent_skill_reviews(version_id,skill_id,baseline_version,baseline_hash,candidate_hash,suite_hash,report,manifest,release_version)
      VALUES(?,?,?,?,?,?,?,?,?) ON CONFLICT(version_id) DO UPDATE SET baseline_version=excluded.baseline_version,
      baseline_hash=excluded.baseline_hash,candidate_hash=excluded.candidate_hash,suite_hash=excluded.suite_hash,
      report=excluded.report,manifest=excluded.manifest,release_version=excluded.release_version WHERE revoked=0`)
      .run(v.id,s.id,input.baselineVersion,result.baselineHash,result.candidateHash,suite,
        JSON.stringify({...result,review,cases}),input.manifestHash,input.releaseVersion);
    return saved.changes ? result : {ok:false,reason:'revoked'};
  }
  function reviewed(s,v) {
    const r = v && receipt(v.id);
    return !!r && r.skill_id === s.id && (v.version == null || r.release_version === v.version) && r.manifest === skillDigest(JSON.stringify(manifest(s,v))) && r.candidate_hash === skillDigest(v.body);
  }
  function canPromote(id) {
    const v = version(id);
    if (!v || !['aday','test'].includes(v.status)) return false;
    const s = skill(v.skill_id), r = receipt(id);
    return !!s && (['yayinda','aday'].includes(s.status) || recovery(s)) && reviewed(s,v) &&
      r.release_version === nextVersion(s) && r.baseline_version === s.version && r.baseline_hash === skillDigest(recovery(s) ? '' : s.body);
  }
  function approved(s) {
    if (!s) return false;
    const v = current(s);
    return !!v && v.body === s.body && reviewed(s,v) && receipt(v.id).release_version === s.version;
  }
  function evidenceFor(s) {
    if (!s || s.status !== 'yayinda' || !approved(s)) return null;
    return {id:s.id,version:s.version,sha256:skillDigest(s.body),
      manifest:skillDigest(JSON.stringify(manifest(s,current(s))))};
  }
  function trustedEvidence() {
    return q("SELECT s.* FROM skills s WHERE s.status='yayinda' AND EXISTS (SELECT 1 FROM agent_skill_reviews r WHERE r.skill_id=s.id AND r.revoked=0 AND r.release_version=s.version)").all()
      .map(evidenceFor).filter(Boolean);
  }
  function trustedVersions() {
    return trustedEvidence().map(({manifest,...version})=>version);
  }
  function acceptsEvidence(evidence) {
    if (!Array.isArray(evidence)) return false;
    if (!evidence.length) return true;
    const trusted = new Map(trustedEvidence().map(v=>[v.id,v]));
    return evidence.every(v=>v && id(v.id) && Number.isSafeInteger(v.version) && v.version>0 &&
      hex(v.sha256) && hex(v.manifest) && trusted.get(v.id)?.version===v.version &&
      trusted.get(v.id)?.sha256===v.sha256 && trusted.get(v.id)?.manifest===v.manifest);
  }
  function revoke(versionId) {
    return q('UPDATE agent_skill_reviews SET revoked=1 WHERE version_id=? AND revoked=0').run(versionId).changes === 1;
  }
  return {subject,record,canPromote,approved,trustedVersions,trustedEvidence,evidenceFor,acceptsEvidence,revoke,reviewed};
}
