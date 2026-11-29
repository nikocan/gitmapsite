import {createHash} from 'node:crypto';
import {createAgentWorkspace} from './agent-workspace.mjs';
import {snapshotDigest} from './agent-quality.mjs';
const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const id=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(x);
const kinds=new Set(['text','color','radius','spacing']);
const cleanText=x=>typeof x==='string'&&x.length<=2000&&x.trim()&&x.isWellFormed()&&!/[\x00-\x1f\x7f]/.test(x);
const escapeText=x=>x.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
function replacement(kind,value){
  if(kind==='text'&&cleanText(value))return escapeText(value);
  if(kind==='color'&&typeof value==='string'&&/^#[0-9a-f]{6}$/i.test(value))return value.toLowerCase();
  if((kind==='radius'||kind==='spacing')&&Number.isInteger(value)&&value>=0&&value<=64)return value+'px';
  throw Error('invalid_visual_value');
}
// The renderer must supply trusted, exact source ranges for a screened snapshot.
// Never infer these ranges from a client selector, iframe message or model output.
export function createVisualEditor({snapshot,artifactId,targets}={}){
  if(!id(artifactId)||!Array.isArray(targets)||!targets.length||targets.length>500)throw Error('invalid_visual_map');
  const base=createAgentWorkspace(snapshot).exportSnapshot(),revision=snapshotDigest(base),files=new Map(base.map(f=>[f.path,f.content]));
  const map=new Map(),ranges=[];
  for(const t of targets){
    const source=files.get(t?.path);
    if(t?.exclusive!==true||!id(t?.id)||map.has(t.id)||typeof source!=='string'||!kinds.has(t.kind)||!Number.isSafeInteger(t.start)||!Number.isSafeInteger(t.end)||t.start<0||t.end<=t.start||t.end>source.length||source.slice(t.start,t.end)!==t.expected||typeof t.label!=='string'||!t.label.trim()||t.label.length>100)throw Error('invalid_visual_target');
    if(t.kind==='text'&&(!/\.html$/i.test(t.path)||/[<>]/.test(t.expected)))throw Error('invalid_text_range');
    if(t.kind==='color'&&!/^#[0-9a-f]{6}$/i.test(t.expected))throw Error('invalid_color_range');
    if(['radius','spacing'].includes(t.kind)&&!/^\d{1,3}px$/.test(t.expected))throw Error('invalid_spacing_range');
    if(ranges.some(r=>r.path===t.path&&r.start<t.end&&t.start<r.end))throw Error('overlapping_visual_targets');
    const row={id:t.id,path:t.path,kind:t.kind,start:t.start,end:t.end,expected:t.expected,label:t.label};map.set(t.id,row);ranges.push(row);
  }
  const mapHash=digest(ranges.slice().sort((a,b)=>a.id.localeCompare(b.id)));
  const publicMap=()=>({artifactId,revision,mapHash,targets:ranges.map(({id,label,kind})=>({id,label,kind}))});
  function prepare({selection,current,value,prompt=''}){
    if(selection?.artifactId!==artifactId||selection?.revision!==revision||selection?.mapHash!==mapHash||snapshotDigest(current)!==revision)throw Error('stale_visual_selection');
    if(selection.scope!==undefined&&selection.scope!=='selected')throw Error('unsupported_visual_scope');
    const target=map.get(selection.targetId);if(!target)throw Error('unknown_visual_target');
    if(typeof prompt!=='string'||prompt.length>4000||prompt.includes('\0'))throw Error('invalid_visual_prompt');
    const next=replacement(target.kind,value),source=files.get(target.path);
    if(next===target.expected)throw Error('no_visual_change');
    const candidate=base.map(f=>f.path===target.path?{path:f.path,content:source.slice(0,target.start)+next+source.slice(target.end)}:{...f});
    const candidateRevision=snapshotDigest(candidate);
    return {status:'candidate',candidate,revision:candidateRevision,baselineRevision:revision,allowedPaths:[target.path],targetId:target.id,scope:'selected',originalPrompt:prompt};
  }
  return {publicMap,prepare};
}
