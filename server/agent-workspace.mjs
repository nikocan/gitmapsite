import { createHash } from "node:crypto";

// A per-job in-memory text workspace, not an OS sandbox. Only the trusted
// server may supply the initial project snapshot and consume the export.
const hash = s => createHash("sha256").update(s).digest("hex");
const bytes = s => Buffer.byteLength(s, "utf8");
const MAX_FILE = 256000, MAX_TOTAL = 2000000, MAX_FILES = 200;
const safePath = p => typeof p === "string" && p.length <= 240 &&
  /^[A-Za-z0-9_.-]+(?:\/[A-Za-z0-9_.-]+)*$/.test(p) &&
  p.split("/").every(x => !x.startsWith(".") && !/^(node_modules|vendor|dist|build|secrets?|credentials?|private|id_rsa|id_ed25519)(\.|$)/i.test(x)) &&
  /\.(js|mjs|cjs|ts|tsx|jsx|css|html|json|md|txt|sql|svg|vue|svelte|py|go|rs|java|xml|yaml|yml)$/i.test(p) &&
  !/(^|\/)[^/]*(secret|credential|password|token|\.pem|\.key)[^/]*$/i.test(p);
const validText = s => typeof s === "string" && !s.includes("\0") && s.isWellFormed() && bytes(s) <= MAX_FILE;
const exact = (a, keys) => a && typeof a === "object" && Object.keys(a).length === keys.length && keys.every(k => Object.hasOwn(a,k));
const schema = (properties, required=Object.keys(properties)) => ({type:"object",properties,required,additionalProperties:false});
const str = {type:"string"}, int = {type:"integer"};
const sha = s => typeof s === "string" && /^[a-f0-9]{64}$/.test(s);
const failure = error => ({ok:false,error});
const collision = (files,path) => [...files.keys()].some(p => p!==path && (p.toLowerCase()===path.toLowerCase() || p.toLowerCase().startsWith(path.toLowerCase()+"/") || path.toLowerCase().startsWith(p.toLowerCase()+"/")));

export function createAgentWorkspace(initial, {writable=false}={}) {
  if (!Array.isArray(initial) || initial.length > MAX_FILES) throw new Error("invalid_snapshot");
  const base = new Map(); let total = 0;
  for(const f of initial) {
    if(!safePath(f?.path)||!validText(f?.content)||base.has(f.path)||collision(base,f.path))throw new Error("invalid_snapshot_file");
    total += bytes(f.content); if(total>MAX_TOTAL)throw new Error("snapshot_too_large");
    base.set(f.path,f.content);
  }
  const files=new Map(base);
  const set=(path,content)=>{
    if(!writable)return failure("read_only");
    if(!safePath(path)||!validText(content)||collision(files,path))return failure("invalid_file");
    const next=total-bytes(files.get(path)??"")+bytes(content);
    if(next>MAX_TOTAL||(!files.has(path)&&files.size>=MAX_FILES))return failure("workspace_limit");
    files.set(path,content);total=next;return {ok:true,path,sha256:hash(content)};
  };
  const changes=()=>[...files].filter(([p,s])=>base.get(p)!==s).sort(([a],[b])=>a.localeCompare(b)).map(([path,content])=>({path,kind:base.has(path)?"modified":"added",before:base.has(path)?hash(base.get(path)):null,after:hash(content),bytes:bytes(content)}));
  const tools={
    list_files:{description:"List authorized project files, sizes and revisions.",schema:schema({offset:int}),validate:a=>exact(a,["offset"])&&Number.isSafeInteger(a.offset)&&a.offset>=0,run:({offset})=>{const rows=[...files].sort(([a],[b])=>a.localeCompare(b));return {ok:true,files:rows.slice(offset,offset+20).map(([path,s])=>({path,bytes:bytes(s),sha256:hash(s)})),next:offset+20<rows.length?offset+20:null};}},
    read_file:{description:"Read a bounded slice of a project text file. Offsets are UTF-16 code units.",schema:schema({path:str,offset:int}),validate:a=>exact(a,["path","offset"])&&safePath(a.path)&&Number.isSafeInteger(a.offset)&&a.offset>=0,
      run:({path,offset})=>{const s=files.get(path);if(s===undefined)return failure("not_found");if(offset>s.length)return failure("invalid_offset");const content=s.slice(offset,offset+4000);return {ok:true,path,sha256:hash(s),content,next:offset+content.length<s.length?offset+content.length:null};}},
    search_files:{description:"Search a literal string in authorized project text files.",schema:schema({query:str}),validate:a=>exact(a,["query"])&&typeof a.query==="string"&&a.query.length>=2&&a.query.length<=160,
      run:({query})=>{const matches=[];for(const [path,s] of files){const at=s.indexOf(query);if(at>=0)matches.push({path,offset:at,excerpt:s.slice(Math.max(0,at-60),at+query.length+60)});if(matches.length===20)break;}return {ok:true,matches};}},
    replace_text:{description:"Replace one unique exact occurrence, guarded by the latest file SHA-256.",schema:schema({path:str,expectedSha:str,before:str,after:str}),validate:a=>exact(a,["path","expectedSha","before","after"])&&safePath(a.path)&&sha(a.expectedSha)&&validText(a.before)&&a.before.length>0&&validText(a.after),
      run:({path,expectedSha,before,after})=>{if(!writable)return failure("read_only");const s=files.get(path);if(s===undefined)return failure("not_found");if(hash(s)!==expectedSha)return failure("stale_revision");const i=s.indexOf(before);if(i<0||s.indexOf(before,i+1)>=0)return failure("non_unique_match");return set(path,s.slice(0,i)+after+s.slice(i+before.length));}},
    create_file:{description:"Create a new authorized text file. Cannot overwrite an existing file.",schema:schema({path:str,content:str}),validate:a=>exact(a,["path","content"])&&safePath(a.path)&&validText(a.content),run:({path,content})=>files.has(path)?failure("already_exists"):set(path,content)},
    changes:{description:"Show changed files and before/after hashes, without publishing.",schema:schema({}),validate:a=>exact(a,[]),run:()=>({ok:true,changes:changes()})}
  };
  return {tools,changes,exportSnapshot:()=>[...files].map(([path,content])=>({path,content})),rollback:()=>{files.clear();total=0;for(const [p,s] of base){files.set(p,s);total+=bytes(s);}}};
}
