// Gitmapp yerleşik uygulama arka ucu (v9.50.6):
// Üretilen uygulamalar için hem Stüdyo önizlemesinde hem de yayında çalışan
// gerçek SQLite anahtar-değer (app_data), yapılandırılmış koleksiyon CRUD (app_records),
// son kullanıcı kimlik doğrulaması (app_users / window.GitmappAuth) ve satır bazlı owner_id izolasyonu.
// K5 uyumu: yalnızca node: yerleşik modülleri; K6 uyumu: yalnız eklemeli şema (mevcut tablolar silinmez).
import { createHash, createHmac, randomBytes, randomUUID, scryptSync, timingSafeEqual } from "node:crypto";

export const MAX_VALUE_BYTES = 65536;
export const MAX_KV_KEYS = 200;
export const MAX_RECORDS_PER_SCOPE = 2000;
export const MAX_LIST_LIMIT = 500;
export const MAX_APP_USERS_PER_SCOPE = 5000;
export const MAX_USER_META_BYTES = 4096;
export const MAX_ORGS_PER_SCOPE = 500;
export const MAX_ORG_MEMBERS = 200;
export const MAX_ORG_INVITES = 100;
export const RESET_CODE_TTL_SEC = 900;
const APP_TOKEN_TTL_SEC = 30 * 86400;
const VALID_ORG_ROLES = new Set(["owner", "admin", "member"]);

export const validCollection = (name) => typeof name === "string" && /^[a-z][a-z0-9_-]{0,47}$/i.test(name);
export const validRecordId = (id) => typeof id === "string" && /^[a-zA-Z0-9._-]{1,64}$/.test(id);
export const validKey = (k) => typeof k === "string" && /^[\w.\-:]{1,64}$/.test(k);
export const validScopePart = (s) => typeof s === "string" && /^[a-zA-Z0-9._:-]{1,64}$/.test(s);
export const validEmail = (e) => typeof e === "string" && e.length <= 160 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e);
export const isPrivateCollection = (name) => typeof name === "string" && /^(?:my_|private_)/i.test(name);
export const isOrgCollection = (name) => typeof name === "string" && /^(?:org_|team_)/i.test(name);
export const validOrgId = (id) => typeof id === "string" && /^org_[a-zA-Z0-9_-]{4,40}$/.test(id);
export const validOrgRole = (r) => VALID_ORG_ROLES.has(String(r || "").toLowerCase());
const sha256Hex = (v) => createHash("sha256").update(String(v || "")).digest("hex");

function cleanOrgSlug(raw, fallback = "ekip") {
  const s = String(raw || "")
    .toLowerCase()
    .replace(/ı/g, "i").replace(/ğ/g, "g").replace(/ü/g, "u").replace(/ş/g, "s").replace(/ö/g, "o").replace(/ç/g, "c")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return s || fallback;
}

function cleanScopeHeader(raw) {
  const s = String(raw || "").trim();
  if (!s) return "draft";
  const safe = s.replace(/[^a-zA-Z0-9._:-]/g, "_").slice(0, 64);
  return validScopePart(safe) ? safe : "draft";
}

function safeJsonParse(raw, fallback = null) {
  try { return JSON.parse(raw); } catch { return fallback; }
}

function bearerToken(req) {
  const h = String(req?.headers?.authorization || "").trim();
  return h.toLowerCase().startsWith("bearer ") ? h.slice(7).trim() : "";
}

function toRecordObj(row) {
  if (!row) return null;
  const parsed = safeJsonParse(row.data, {});
  const base = parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : { value: parsed };
  return { ...base, id: row.id, ownerId: row.owner_id || null, orgId: row.org_id || null, createdAt: row.created, updatedAt: row.updated };
}

function pubAppUser(row) {
  if (!row) return null;
  const meta = safeJsonParse(row.meta, {});
  return {
    id: row.id,
    email: row.email,
    name: row.name || "",
    role: row.role || "member",
    meta: meta && typeof meta === "object" && !Array.isArray(meta) ? meta : {},
    createdAt: row.created,
    updatedAt: row.updated,
  };
}

function matchesWhere(rec, where) {
  if (!where || typeof where !== "object" || Array.isArray(where)) return true;
  for (const [k, expected] of Object.entries(where)) {
    if (k === "__proto__" || k === "constructor" || k === "prototype") continue;
    const actual = rec[k];
    if (expected === null) {
      if (actual != null) return false;
    } else if (typeof expected === "boolean" || typeof expected === "number" || typeof expected === "string") {
      if (actual !== expected && String(actual ?? "") !== String(expected)) return false;
    }
  }
  return true;
}

export function publishedBackendScript(prefix = "") {
  const base = String(prefix || "");
  return `<script data-gm-backend>(function(){
var P=${JSON.stringify(base)};
var TK="gm_app_tok:"+P;
var OK="gm_app_org:"+P;
var memTok="";
var memOrg="";
var listeners=[];
var orgListeners=[];
function getTok(){try{return localStorage.getItem(TK)||memTok||""}catch(e){return memTok||""}}
function setTok(t){memTok=String(t||"");try{if(memTok)localStorage.setItem(TK,memTok);else localStorage.removeItem(TK)}catch(e){}}
function getOrg(){try{return localStorage.getItem(OK)||memOrg||""}catch(e){return memOrg||""}}
function setOrg(id){memOrg=String(id||"");try{if(memOrg)localStorage.setItem(OK,memOrg);else localStorage.removeItem(OK)}catch(e){}for(var i=0;i<orgListeners.length;i++){try{orgListeners[i](memOrg||null)}catch(e){}}}
function emit(u){for(var i=0;i<listeners.length;i++){try{listeners[i](u)}catch(e){}}}
function hdrs(extra,hasBody){
 var h={};var t=getTok();
 if(hasBody)h["Content-Type"]="application/json";
 if(t)h["Authorization"]="Bearer "+t;
 if(extra)for(var k in extra){if(Object.prototype.hasOwnProperty.call(extra,k))h[k]=extra[k]}
 return h;
}
async function req(url,opts){
 var r=await fetch(url,opts);
 if(r.status===404)return {__notFound:true,status:404};
 var j=await r.json().catch(function(){return {}});
 if(!r.ok){var err=new Error(j.error||"İstek tamamlanamadı ("+r.status+")");err.status=r.status;throw err;}
 return j;
}
function enc(v){return encodeURIComponent(String(v||""))}
var auth={
 mode:"cloud",
 token:function(){return getTok()||null},
 async register(input){
  input=input||{};
  var j=await req(P+"/_auth/register",{method:"POST",headers:hdrs(null,true),body:JSON.stringify({email:input.email||"",password:input.password||"",name:input.name||"",meta:input.meta||undefined})});
  if(j.token)setTok(j.token);
  emit(j.user||null);
  return j;
 },
 async login(input){
  input=input||{};
  var j=await req(P+"/_auth/login",{method:"POST",headers:hdrs(null,true),body:JSON.stringify({email:input.email||"",password:input.password||""})});
  if(j.token)setTok(j.token);
  emit(j.user||null);
  return j;
 },
 async me(){
  if(!getTok())return null;
  try{var j=await req(P+"/_auth/me",{method:"GET",headers:hdrs(null,false)});return j.__notFound?null:(j.user||null)}
  catch(e){if(e&&e.status===401){setTok("");setOrg("");emit(null);return null}throw e}
 },
 async updateProfile(patch){
  var j=await req(P+"/_auth/me",{method:"PATCH",headers:hdrs(null,true),body:JSON.stringify(patch||{})});
  emit(j.user||null);
  return j.user||null;
 },
 async changePassword(input){
  input=input||{};
  var j=await req(P+"/_auth/change-password",{method:"POST",headers:hdrs(null,true),body:JSON.stringify({currentPassword:input.currentPassword||"",newPassword:input.newPassword||""})});
  if(j.token)setTok(j.token);
  if(j.user)emit(j.user);
  return j;
 },
 async requestPasswordReset(email){
  return await req(P+"/_auth/reset-request",{method:"POST",headers:hdrs(null,true),body:JSON.stringify({email:typeof email==="string"?email:(email&&email.email)||""})});
 },
 async confirmPasswordReset(input){
  input=input||{};
  var j=await req(P+"/_auth/reset-confirm",{method:"POST",headers:hdrs(null,true),body:JSON.stringify({email:input.email||"",code:input.code||"",newPassword:input.newPassword||""})});
  if(j.token)setTok(j.token);
  if(j.user)emit(j.user);
  return j;
 },
 async logout(){
  var t=getTok();
  try{if(t)await req(P+"/_auth/logout",{method:"POST",headers:hdrs(null,false)})}catch(e){}
  setTok("");setOrg("");emit(null);return true;
 },
 onChange:function(fn){
  if(typeof fn!=="function")return function(){};
  listeners.push(fn);
  return function(){listeners=listeners.filter(function(x){return x!==fn})};
 }
};
var org={
 mode:"cloud",
 active:function(){return getOrg()||null},
 setActive:function(orgId){setOrg(orgId||"");return getOrg()||null},
 async list(){
  var j=await req(P+"/_org",{method:"GET",headers:hdrs(null,false)});
  return j.orgs||[];
 },
 async create(input){
  input=input||{};
  var j=await req(P+"/_org",{method:"POST",headers:hdrs(null,true),body:JSON.stringify({name:input.name||"",slug:input.slug||undefined,meta:input.meta||undefined})});
  if(j.org&&j.org.id)setOrg(j.org.id);
  return j;
 },
 async members(orgId){
  var oid=orgId||getOrg();
  var j=await req(P+"/_org/"+enc(oid)+"/members",{method:"GET",headers:hdrs(null,false)});
  return j.members||[];
 },
 async invite(orgId,input){
  var oid=orgId||getOrg();
  input=input||{};
  return await req(P+"/_org/"+enc(oid)+"/invites",{method:"POST",headers:hdrs(null,true),body:JSON.stringify({email:input.email||"",role:input.role||"member",expiresHours:input.expiresHours})});
 },
 async invites(orgId){
  var oid=orgId||getOrg();
  var j=await req(P+"/_org/"+enc(oid)+"/invites",{method:"GET",headers:hdrs(null,false)});
  return j.invites||[];
 },
 async revokeInvite(orgId,code){
  var oid=orgId||getOrg();
  return await req(P+"/_org/"+enc(oid)+"/invites/"+enc(code),{method:"DELETE",headers:hdrs(null,false)});
 },
 async acceptInvite(code){
  var j=await req(P+"/_org/accept",{method:"POST",headers:hdrs(null,true),body:JSON.stringify({code:String(code||"").trim()})});
  if(j.org&&j.org.id)setOrg(j.org.id);
  return j;
 },
 async updateMemberRole(orgId,userId,role){
  var oid=orgId||getOrg();
  return await req(P+"/_org/"+enc(oid)+"/members/"+enc(userId),{method:"PATCH",headers:hdrs(null,true),body:JSON.stringify({role:role})});
 },
 async removeMember(orgId,userId){
  var oid=orgId||getOrg();
  return await req(P+"/_org/"+enc(oid)+"/members/"+enc(userId),{method:"DELETE",headers:hdrs(null,false)});
 },
 onChange:function(fn){
  if(typeof fn!=="function")return function(){};
  orgListeners.push(fn);
  return function(){orgListeners=orgListeners.filter(function(x){return x!==fn})};
 }
};
var fn={
 mode:"cloud",
 url:function(name){return (location.origin||"")+P+"/_fn/"+enc(name)},
 async call(name,body,opts){
  opts=opts||{};
  var method=String(opts.method||"POST").toUpperCase();
  var extra={};var has=false;
  var oid=opts.orgId?String(opts.orgId):(getOrg()||"");
  if(oid){extra["X-GM-Org"]=oid;has=true;}
  if(opts.headers&&typeof opts.headers==="object"){for(var hk in opts.headers){if(Object.prototype.hasOwnProperty.call(opts.headers,hk)){extra[hk]=String(opts.headers[hk]);has=true;}}}
  var qs=oid?"?orgId="+enc(oid):"";
  var init={method:method,headers:hdrs(has?extra:null,method!=="GET"&&method!=="HEAD")};
  if(method!=="GET"&&method!=="HEAD"&&body!==undefined)init.body=JSON.stringify(body);
  return await req(P+"/_fn/"+enc(name)+qs,init);
 }
};
var billing={
 mode:"cloud",
 async plans(){
  var j=await req(P+"/_billing/plans",{method:"GET",headers:hdrs(null,false)});
  return j.plans||[];
 },
 async status(orgId){
  var oid=orgId||getOrg()||"";
  var ex=oid?{"X-GM-Org":oid}:null;
  var qs=oid?"?orgId="+enc(oid):"";
  return await req(P+"/_billing/status"+qs,{method:"GET",headers:hdrs(ex,false)});
 },
 async checkout(planCode,opts){
  if(planCode&&typeof planCode==="object"){opts=planCode;planCode=opts.planCode||opts.plan||"";}
  opts=opts||{};
  var oid=opts.orgId||getOrg()||"";
  var ex=oid?{"X-GM-Org":oid}:null;
  var qs=oid?"?orgId="+enc(oid):"";
  return await req(P+"/_billing/checkout"+qs,{method:"POST",headers:hdrs(ex,true),body:JSON.stringify({planCode:String(planCode||""),provider:opts.provider||"stripe",successUrl:opts.successUrl||"",cancelUrl:opts.cancelUrl||""})});
 },
 async cancel(opts){
  opts=opts||{};
  var oid=opts.orgId||getOrg()||"";
  var ex=oid?{"X-GM-Org":oid}:null;
  var qs=oid?"?orgId="+enc(oid):"";
  return await req(P+"/_billing/cancel"+qs,{method:"POST",headers:hdrs(ex,true),body:JSON.stringify({immediate:!!opts.immediate})});
 }
};
var storage={
 mode:"cloud",
 async upload(fileOrObj,opts){
  opts=opts||{};
  var payload={};
  if(typeof Blob!=="undefined"&&fileOrObj instanceof Blob){
   var b64=await new Promise(function(ok,bad){
    var fr=new FileReader();
    fr.onload=function(){var s=String(fr.result||"");var i=s.indexOf(",");ok(i>=0?s.slice(i+1):s)};
    fr.onerror=function(){bad(new Error("Dosya okunamadı"))};
    fr.readAsDataURL(fileOrObj);
   });
   payload={filename:opts.filename||fileOrObj.name||"dosya.bin",mimeType:opts.mimeType||fileOrObj.type||"application/octet-stream",dataBase64:b64,visibility:opts.visibility||(opts.orgId||getOrg()?"org":"private"),orgId:opts.orgId||""};
  }else{
   var obj=fileOrObj&&typeof fileOrObj==="object"?fileOrObj:{};
   payload={filename:obj.filename||opts.filename||"dosya.bin",mimeType:obj.mimeType||opts.mimeType||"application/octet-stream",dataBase64:obj.dataBase64||obj.data||"",visibility:obj.visibility||opts.visibility||(obj.orgId||opts.orgId?"org":"private"),orgId:obj.orgId||opts.orgId||""};
  }
  var oid=payload.orgId||(payload.visibility==="org"?getOrg():"");
  if(oid)payload.orgId=oid;
  var ex=oid?{"X-GM-Org":oid}:null;
  var j=await req(P+"/_files",{method:"POST",headers:hdrs(ex,true),body:JSON.stringify(payload)});
  return j.file||j;
 },
 async list(opts){
  opts=opts||{};
  var qs=[];var ex={};var has=false;
  var oid=opts.orgId||(opts.orgScoped?getOrg():"");
  if(oid){qs.push("orgId="+enc(oid));ex["X-GM-Org"]=oid;has=true;}
  if(opts.mine){qs.push("mine=1");ex["X-GM-Mine"]="1";has=true;}
  var j=await req(P+"/_files"+(qs.length?"?"+qs.join("&"):""),{method:"GET",headers:hdrs(has?ex:null,false)});
  return j.files||[];
 },
 url(id){return P+"/_files/"+enc(id)},
 async signedUrl(id,opts){
  opts=opts||{};
  var oid=opts.orgId||getOrg()||"";
  var ex=oid?{"X-GM-Org":oid}:null;
  return await req(P+"/_files/"+enc(id)+"/url",{method:"GET",headers:hdrs(ex,false)});
 },
 async remove(id,opts){
  opts=opts||{};
  var oid=opts.orgId||getOrg()||"";
  var ex=oid?{"X-GM-Org":oid}:null;
  return await req(P+"/_files/"+enc(id),{method:"DELETE",headers:hdrs(ex,false)});
 }
};
var cron={
 mode:"cloud",
 async jobs(orgId){
  var oid=orgId||getOrg()||"";
  var ex=oid?{"X-GM-Org":oid}:null;
  var qs=oid?"?orgId="+enc(oid):"";
  var j=await req(P+"/_cron/jobs"+qs,{method:"GET",headers:hdrs(ex,false)});
  return j.jobs||[];
 },
 async run(name,opts){
  opts=opts||{};
  var oid=opts.orgId||getOrg()||"";
  var ex=oid?{"X-GM-Org":oid}:null;
  var qs=oid?"?orgId="+enc(oid):"";
  return await req(P+"/_cron/jobs/"+enc(name)+"/run"+qs,{method:"POST",headers:hdrs(ex,true),body:JSON.stringify({})});
 },
 async runs(opts){
  opts=opts||{};
  var oid=opts.orgId||getOrg()||"";
  var ex=oid?{"X-GM-Org":oid}:null;
  var qs=oid?"?orgId="+enc(oid):"";
  var j=await req(P+"/_cron/runs"+qs,{method:"GET",headers:hdrs(ex,false)});
  return j.runs||[];
 }
};
var api={
 mode:"cloud",
 auth:auth,
 org:org,
 fn:fn,
 billing:billing,
 storage:storage,
 cron:cron,
 async get(k){var j=await req(P+"/_data/"+enc(k),{headers:hdrs(null,false)});return j.__notFound?null:j.value},
 async set(k,v){await req(P+"/_data/"+enc(k),{method:"PUT",headers:hdrs(null,true),body:JSON.stringify({value:v})});return true},
 async remove(k){var j=await req(P+"/_data/"+enc(k),{method:"DELETE",headers:hdrs(null,false)});return !j.__notFound},
 async keys(){var j=await req(P+"/_data/",{headers:hdrs(null,false)});return j.keys||[]},
 async collections(){var j=await req(P+"/_api",{headers:hdrs(null,false)});return j.collections||[]},
 collection(name){
  var cOpts=arguments[1]||{};
  var mine=!!(cOpts.ownerOnly||cOpts.mine||/^(?:my_|private_)/i.test(String(name||"")));
  var isOrg=!!(cOpts.orgId||cOpts.orgScoped||/^(?:org_|team_)/i.test(String(name||"")));
  var fixedOrg=cOpts.orgId?String(cOpts.orgId):"";
  function mkExtra(){
   var ex={};var has=false;
   if(mine){ex["X-GM-Mine"]="1";has=true;}
   var oid=fixedOrg||(isOrg?getOrg():"");
   if(oid){ex["X-GM-Org"]=oid;has=true;}
   return has?ex:null;
  }
  function mkQs(baseQs){
   var qs=baseQs?baseQs.slice():[];
   if(mine)qs.push("mine=1");
   var oid=fixedOrg||(isOrg?getOrg():"");
   if(oid)qs.push("orgId="+enc(oid));
   return qs.length?"?"+qs.join("&"):"";
  }
  var base=P+"/_api/"+enc(name);
  return {
   async list(opts){
    opts=opts||{};var qs=[];
    if(opts.limit!=null)qs.push("limit="+enc(opts.limit));
    if(opts.offset!=null)qs.push("offset="+enc(opts.offset));
    if(opts.where&&typeof opts.where==="object")qs.push("where="+enc(JSON.stringify(opts.where)));
    var j=await req(base+mkQs(qs),{headers:hdrs(mkExtra(),false)});
    return j.items||[];
   },
   async get(id){var j=await req(base+"/"+enc(id)+mkQs([]),{headers:hdrs(mkExtra(),false)});return j.__notFound?null:j.item},
   async create(data){var j=await req(base+mkQs([]),{method:"POST",headers:hdrs(mkExtra(),true),body:JSON.stringify(data||{})});return j.item},
   async update(id,patch){var j=await req(base+"/"+enc(id)+mkQs([]),{method:"PATCH",headers:hdrs(mkExtra(),true),body:JSON.stringify(patch||{})});if(j.__notFound)throw new Error("Kayıt bulunamadı");return j.item},
   async remove(id){var j=await req(base+"/"+enc(id)+mkQs([]),{method:"DELETE",headers:hdrs(mkExtra(),false)});return !j.__notFound},
   async clear(){await req(base+mkQs([]),{method:"DELETE",headers:hdrs(mkExtra(),false)});return true}
  };
 },
 privateCollection(name){return api.collection(name,{ownerOnly:true})},
 orgCollection(name,orgId){return api.collection(name,{orgScoped:true,orgId:orgId||undefined})}
};
window.GitmappAuth=auth;
window.GitmappOrg=org;
window.GitmappFn=fn;
window.GitmappBilling=billing;
window.GitmappStorage=storage;
window.GitmappCron=cron;
window.GitmappDB=api;
window.GitmappBackend=api;
})();</script>`;
}

export function registerAppBackend({ db, route, need, HttpErr, useAi, clientIp, secret, sendResetMail = null }) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS app_data(
      slug TEXT NOT NULL,
      k TEXT NOT NULL,
      v TEXT,
      updated TEXT DEFAULT (datetime('now')),
      PRIMARY KEY(slug, k)
    );
    CREATE TABLE IF NOT EXISTS app_records(
      scope TEXT NOT NULL,
      collection TEXT NOT NULL,
      id TEXT NOT NULL,
      data TEXT NOT NULL,
      owner_id TEXT DEFAULT '',
      created TEXT DEFAULT (datetime('now')),
      updated TEXT DEFAULT (datetime('now')),
      PRIMARY KEY(scope, collection, id)
    );
    CREATE TABLE IF NOT EXISTS app_users(
      scope TEXT NOT NULL,
      id TEXT NOT NULL,
      email TEXT NOT NULL,
      name TEXT DEFAULT '',
      pass TEXT NOT NULL,
      role TEXT DEFAULT 'member',
      meta TEXT DEFAULT '{}',
      session_version INTEGER DEFAULT 0,
      created TEXT DEFAULT (datetime('now')),
      updated TEXT DEFAULT (datetime('now')),
      PRIMARY KEY(scope, id),
      UNIQUE(scope, email)
    );
    CREATE INDEX IF NOT EXISTS app_users_scope_email_idx ON app_users(scope, email);
    CREATE TABLE IF NOT EXISTS app_orgs(
      scope TEXT NOT NULL,
      id TEXT NOT NULL,
      name TEXT NOT NULL,
      slug TEXT NOT NULL,
      owner_user_id TEXT NOT NULL,
      plan TEXT DEFAULT 'free',
      meta TEXT DEFAULT '{}',
      created TEXT DEFAULT (datetime('now')),
      updated TEXT DEFAULT (datetime('now')),
      PRIMARY KEY(scope, id),
      UNIQUE(scope, slug)
    );
    CREATE TABLE IF NOT EXISTS app_org_members(
      scope TEXT NOT NULL,
      org_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      role TEXT DEFAULT 'member',
      created TEXT DEFAULT (datetime('now')),
      updated TEXT DEFAULT (datetime('now')),
      PRIMARY KEY(scope, org_id, user_id)
    );
    CREATE INDEX IF NOT EXISTS app_org_members_user_idx ON app_org_members(scope, user_id);
    CREATE TABLE IF NOT EXISTS app_org_invites(
      scope TEXT NOT NULL,
      code TEXT NOT NULL,
      org_id TEXT NOT NULL,
      email TEXT DEFAULT '',
      role TEXT DEFAULT 'member',
      created_by TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      used_by TEXT DEFAULT '',
      used_at TEXT DEFAULT '',
      created TEXT DEFAULT (datetime('now')),
      PRIMARY KEY(scope, code)
    );
    CREATE INDEX IF NOT EXISTS app_org_invites_org_idx ON app_org_invites(scope, org_id);
    CREATE TABLE IF NOT EXISTS app_password_resets(
      scope TEXT NOT NULL,
      code_hash TEXT NOT NULL,
      user_id TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      used_at TEXT DEFAULT '',
      created TEXT DEFAULT (datetime('now')),
      PRIMARY KEY(scope, code_hash)
    );
  `);
  // Mevcut veritabanları için eklemeli owner_id ve org_id sütunları
  try { db.exec("ALTER TABLE app_records ADD COLUMN owner_id TEXT DEFAULT ''"); } catch {}
  try { db.exec("ALTER TABLE app_records ADD COLUMN org_id TEXT DEFAULT ''"); } catch {}
  db.exec(`
    CREATE INDEX IF NOT EXISTS app_records_scope_col_idx ON app_records(scope, collection, updated);
    CREATE INDEX IF NOT EXISTS app_records_scope_col_owner_idx ON app_records(scope, collection, owner_id, updated);
    CREATE INDEX IF NOT EXISTS app_records_scope_col_org_idx ON app_records(scope, collection, org_id, updated);
  `);

  // Platform oturum anahtarından alan-ayrımlı (domain-separated) uygulama kullanıcı jetonu anahtarı
  const appAuthKey = createHmac("sha256", String(secret || randomBytes(32).toString("hex")))
    .update("gitmapp:app-auth:v1")
    .digest();

  const q = (sql) => db.prepare(sql);
  let quotaGuard = null;
  function setQuotaGuard(fn) { quotaGuard = typeof fn === "function" ? fn : null; }
  const fail = (code, msg) => {
    if (HttpErr) throw new HttpErr(code, msg);
    need(false, code, msg);
  };

  function hashAppPw(pw) {
    const salt = randomBytes(16).toString("hex");
    return salt + ":" + scryptSync(pw, salt, 64).toString("hex");
  }
  function checkAppPw(pw, stored) {
    if (!stored || typeof stored !== "string" || !stored.includes(":")) return false;
    const [salt, hex] = stored.split(":");
    if (!salt || !hex) return false;
    try {
      const a = scryptSync(pw, salt, 64);
      const b = Buffer.from(hex, "hex");
      return a.length === b.length && timingSafeEqual(a, b);
    } catch { return false; }
  }
  function signAppToken({ scope, uid, v = 0 }) {
    const now = Math.floor(Date.now() / 1000);
    const payload = Buffer.from(JSON.stringify({
      typ: "gm_app_user",
      scope,
      uid,
      v: Number(v) || 0,
      iat: now,
      exp: now + APP_TOKEN_TTL_SEC,
    })).toString("base64url");
    const sig = createHmac("sha256", appAuthKey).update(payload).digest("base64url");
    return payload + "." + sig;
  }
  function verifyAppToken(expectedScope, token) {
    if (!token || typeof token !== "string") return null;
    const dot = token.indexOf(".");
    if (dot <= 0 || token.indexOf(".", dot + 1) !== -1) return null;
    const p = token.slice(0, dot);
    const s = token.slice(dot + 1);
    const exp = createHmac("sha256", appAuthKey).update(p).digest("base64url");
    if (!/^[A-Za-z0-9_-]{43}$/.test(s) || s.length !== exp.length) return null;
    if (!timingSafeEqual(Buffer.from(s), Buffer.from(exp))) return null;
    try {
      const obj = JSON.parse(Buffer.from(p, "base64url").toString("utf8"));
      if (obj?.typ !== "gm_app_user") return null;
      if (obj.scope !== expectedScope || !obj.uid) return null;
      if (!Number.isFinite(obj.exp) || obj.exp <= Math.floor(Date.now() / 1000)) return null;
      return obj;
    } catch { return null; }
  }

  function sanitizeUserMeta(raw) {
    if (raw == null) return "{}";
    need(typeof raw === "object" && !Array.isArray(raw), 400, "Kullanıcı meta verisi JSON nesnesi olmalı");
    const copy = {};
    for (const [k, v] of Object.entries(raw)) {
      if (k === "__proto__" || k === "constructor" || k === "prototype") continue;
      copy[k] = v;
    }
    const s = JSON.stringify(copy);
    need(Buffer.byteLength(s, "utf8") <= MAX_USER_META_BYTES, 413, "Kullanıcı meta verisi en fazla 4 KB olabilir");
    return s;
  }

  // ---------- Son Kullanıcı Kimlik Doğrulama (app_users) ----------
  function registerAppUser(scope, raw = {}) {
    const email = String(raw?.email || "").trim().toLowerCase();
    const password = String(raw?.password || "");
    const name = String(raw?.name || "").trim().slice(0, 80);
    need(validEmail(email), 400, "Geçerli bir e-posta adresi girin");
    need(password.length >= 6 && password.length <= 128, 400, "Şifre 6 ile 128 karakter arasında olmalı");
    const metaStr = sanitizeUserMeta(raw?.meta);
    const total = q("SELECT COUNT(*) n FROM app_users WHERE scope=?").get(scope).n;
    need(total < MAX_APP_USERS_PER_SCOPE, 409, "Bu uygulama en fazla 5000 kullanıcı hesabı destekliyor");
    const exists = q("SELECT 1 FROM app_users WHERE scope=? AND email=?").get(scope, email);
    need(!exists, 409, "Bu e-posta zaten kayıtlı");
    const id = "u_" + randomUUID().replace(/-/g, "").slice(0, 20);
    q("INSERT INTO app_users(scope,id,email,name,pass,role,meta,session_version,created,updated) VALUES(?,?,?,?,?,'member',?,0,datetime('now'),datetime('now'))")
      .run(scope, id, email, name, hashAppPw(password), metaStr);
    const row = q("SELECT * FROM app_users WHERE scope=? AND id=?").get(scope, id);
    return { token: signAppToken({ scope, uid: id, v: 0 }), user: pubAppUser(row) };
  }

  function loginAppUser(scope, raw = {}) {
    const email = String(raw?.email || "").trim().toLowerCase();
    const password = String(raw?.password || "");
    need(validEmail(email) && password.length > 0 && password.length <= 128, 401, "E-posta veya şifre hatalı");
    const row = q("SELECT * FROM app_users WHERE scope=? AND email=?").get(scope, email);
    need(row && checkAppPw(password, row.pass), 401, "E-posta veya şifre hatalı");
    return { token: signAppToken({ scope, uid: row.id, v: row.session_version }), user: pubAppUser(row) };
  }

  function getAppUserByToken(scope, token) {
    const payload = verifyAppToken(scope, token);
    if (!payload) return null;
    const row = q("SELECT * FROM app_users WHERE scope=? AND id=?").get(scope, payload.uid);
    if (!row || Number(row.session_version) !== Number(payload.v)) return null;
    return pubAppUser(row);
  }

  function updateAppUserProfile(scope, userId, raw = {}) {
    const row = q("SELECT * FROM app_users WHERE scope=? AND id=?").get(scope, userId);
    need(row, 404, "Kullanıcı bulunamadı");
    const nextName = raw && Object.prototype.hasOwnProperty.call(raw, "name")
      ? String(raw.name || "").trim().slice(0, 80)
      : (row.name || "");
    const nextMeta = raw && Object.prototype.hasOwnProperty.call(raw, "meta")
      ? sanitizeUserMeta(raw.meta)
      : (row.meta || "{}");
    q("UPDATE app_users SET name=?, meta=?, updated=datetime('now') WHERE scope=? AND id=?")
      .run(nextName, nextMeta, scope, userId);
    return pubAppUser(q("SELECT * FROM app_users WHERE scope=? AND id=?").get(scope, userId));
  }

  function logoutAllAppUserSessions(scope, userId) {
    const r = q("UPDATE app_users SET session_version=session_version+1, updated=datetime('now') WHERE scope=? AND id=?")
      .run(scope, userId);
    return { ok: true, revoked: r.changes > 0 };
  }

  function countAppUsers(scope) {
    try { return q("SELECT COUNT(*) n FROM app_users WHERE scope=?").get(scope)?.n || 0; } catch { return 0; }
  }

  function changeAppUserPassword(scope, userId, raw = {}) {
    const currentPassword = String(raw?.currentPassword || "");
    const newPassword = String(raw?.newPassword || "");
    need(currentPassword.length > 0 && currentPassword.length <= 128, 400, "Mevcut şifrenizi girin");
    need(newPassword.length >= 6 && newPassword.length <= 128, 400, "Yeni şifre 6 ile 128 karakter arasında olmalı");
    const row = q("SELECT * FROM app_users WHERE scope=? AND id=?").get(scope, userId);
    need(row, 404, "Kullanıcı bulunamadı");
    need(checkAppPw(currentPassword, row.pass), 401, "Mevcut şifre hatalı");
    q("UPDATE app_users SET pass=?, session_version=session_version+1, updated=datetime('now') WHERE scope=? AND id=?")
      .run(hashAppPw(newPassword), scope, userId);
    const updated = q("SELECT * FROM app_users WHERE scope=? AND id=?").get(scope, userId);
    return { ok: true, token: signAppToken({ scope, uid: updated.id, v: updated.session_version }), user: pubAppUser(updated) };
  }

  function requestAppPasswordReset(scope, raw = {}, { exposeCode = false } = {}) {
    const email = String(raw?.email || "").trim().toLowerCase();
    const out = { ok: true, expiresInSec: RESET_CODE_TTL_SEC };
    if (!validEmail(email)) return out;
    const row = q("SELECT id FROM app_users WHERE scope=? AND email=?").get(scope, email);
    if (!row) return out;
    const code = randomBytes(4).toString("hex").toUpperCase();
    const codeHash = sha256Hex(`${scope}:${row.id}:${code}`);
    const expiresAt = new Date(Date.now() + RESET_CODE_TTL_SEC * 1000).toISOString();
    q("INSERT OR REPLACE INTO app_password_resets(scope,code_hash,user_id,expires_at,used_at,created) VALUES(?,?,?,?,'',datetime('now'))")
      .run(scope, codeHash, row.id, expiresAt);
    if (exposeCode) {
      out.previewCode = code;
    } else if (typeof sendResetMail === "function") {
      Promise.resolve(sendResetMail({ scope, email, code, expiresInSec: RESET_CODE_TTL_SEC })).catch(() => {});
    }
    return out;
  }

  function confirmAppPasswordReset(scope, raw = {}) {
    const email = String(raw?.email || "").trim().toLowerCase();
    const code = String(raw?.code || "").trim().toUpperCase();
    const newPassword = String(raw?.newPassword || "");
    need(validEmail(email), 400, "Geçerli bir e-posta adresi girin");
    need(/^[A-F0-9]{6,16}$/.test(code), 400, "Geçersiz sıfırlama kodu");
    need(newPassword.length >= 6 && newPassword.length <= 128, 400, "Yeni şifre 6 ile 128 karakter arasında olmalı");
    const row = q("SELECT * FROM app_users WHERE scope=? AND email=?").get(scope, email);
    need(row, 400, "Sıfırlama kodu geçersiz veya süresi dolmuş");
    const codeHash = sha256Hex(`${scope}:${row.id}:${code}`);
    const rec = q("SELECT * FROM app_password_resets WHERE scope=? AND code_hash=? AND user_id=?").get(scope, codeHash, row.id);
    need(rec && !rec.used_at && Date.parse(rec.expires_at) > Date.now(), 400, "Sıfırlama kodu geçersiz veya süresi dolmuş");
    q("UPDATE app_password_resets SET used_at=datetime('now') WHERE scope=? AND code_hash=?").run(scope, codeHash);
    q("UPDATE app_users SET pass=?, session_version=session_version+1, updated=datetime('now') WHERE scope=? AND id=?")
      .run(hashAppPw(newPassword), scope, row.id);
    const updated = q("SELECT * FROM app_users WHERE scope=? AND id=?").get(scope, row.id);
    return { ok: true, token: signAppToken({ scope, uid: updated.id, v: updated.session_version }), user: pubAppUser(updated) };
  }

  // ---------- Çok Kiracılı Organizasyonlar, Davetler & RBAC ----------
  function pubOrg(row, extra = {}) {
    if (!row) return null;
    const meta = safeJsonParse(row.meta, {});
    return {
      id: row.id,
      name: row.name,
      slug: row.slug,
      ownerUserId: row.owner_user_id,
      plan: row.plan || "free",
      meta: meta && typeof meta === "object" && !Array.isArray(meta) ? meta : {},
      createdAt: row.created,
      updatedAt: row.updated,
      ...extra,
    };
  }

  function getOrgMembership(scope, orgId, userId) {
    if (!orgId || !userId || !validOrgId(orgId)) return null;
    const mem = q("SELECT * FROM app_org_members WHERE scope=? AND org_id=? AND user_id=?").get(scope, orgId, userId);
    if (!mem) return null;
    const orgRow = q("SELECT * FROM app_orgs WHERE scope=? AND id=?").get(scope, orgId);
    if (!orgRow) return null;
    return { org: pubOrg(orgRow), role: mem.role || "member" };
  }

  function listUserOrgs(scope, userId) {
    need(userId, 401, "Giriş yapın");
    const rows = q(`
      SELECT o.*, m.role AS member_role,
        (SELECT COUNT(*) FROM app_org_members m2 WHERE m2.scope=o.scope AND m2.org_id=o.id) AS member_count
      FROM app_org_members m
      JOIN app_orgs o ON o.scope=m.scope AND o.id=m.org_id
      WHERE m.scope=? AND m.user_id=?
      ORDER BY o.created DESC
    `).all(scope, userId);
    return rows.map((r) => pubOrg(r, { role: r.member_role || "member", memberCount: r.member_count || 1 }));
  }

  function createOrg(scope, userId, raw = {}) {
    need(userId, 401, "Giriş yapın");
    const name = String(raw?.name || "").trim().slice(0, 80);
    need(name.length >= 2, 400, "Organizasyon adı en az 2 karakter olmalı");
    const metaStr = sanitizeUserMeta(raw?.meta);
    const total = q("SELECT COUNT(*) n FROM app_orgs WHERE scope=?").get(scope).n;
    need(total < MAX_ORGS_PER_SCOPE, 409, "Bu uygulama en fazla 500 organizasyon destekliyor");
    let slug = cleanOrgSlug(raw?.slug || name);
    if (q("SELECT 1 FROM app_orgs WHERE scope=? AND slug=?").get(scope, slug)) {
      slug = (slug.slice(0, 40) + "-" + randomBytes(2).toString("hex"));
    }
    const id = "org_" + randomUUID().replace(/-/g, "").slice(0, 16);
    q("INSERT INTO app_orgs(scope,id,name,slug,owner_user_id,plan,meta,created,updated) VALUES(?,?,?,?,?,'free',?,datetime('now'),datetime('now'))")
      .run(scope, id, name, slug, userId, metaStr);
    q("INSERT INTO app_org_members(scope,org_id,user_id,role,created,updated) VALUES(?,?,?,'owner',datetime('now'),datetime('now'))")
      .run(scope, id, userId);
    const orgRow = q("SELECT * FROM app_orgs WHERE scope=? AND id=?").get(scope, id);
    return { org: pubOrg(orgRow, { role: "owner", memberCount: 1 }), membership: { orgId: id, userId, role: "owner" } };
  }

  function listOrgMembers(scope, orgId, actorUserId) {
    need(actorUserId, 401, "Giriş yapın");
    need(validOrgId(orgId), 400, "Geçerli organizasyon kimliği gerekli");
    const mem = getOrgMembership(scope, orgId, actorUserId);
    need(mem, 403, "Bu organizasyonun üyesi değilsiniz");
    const rows = q(`
      SELECT m.user_id, m.role, m.created, u.email, u.name
      FROM app_org_members m
      JOIN app_users u ON u.scope=m.scope AND u.id=m.user_id
      WHERE m.scope=? AND m.org_id=?
      ORDER BY CASE m.role WHEN 'owner' THEN 0 WHEN 'admin' THEN 1 ELSE 2 END, m.created ASC
    `).all(scope, orgId);
    return rows.map((r) => ({ userId: r.user_id, email: r.email, name: r.name || "", role: r.role || "member", createdAt: r.created }));
  }

  function createOrgInvite(scope, orgId, actorUserId, raw = {}) {
    need(actorUserId, 401, "Giriş yapın");
    need(validOrgId(orgId), 400, "Geçerli organizasyon kimliği gerekli");
    const mem = getOrgMembership(scope, orgId, actorUserId);
    need(mem && (mem.role === "owner" || mem.role === "admin"), 403, "Davet oluşturmak için sahip veya yönetici yetkisi gerekli");
    const role = String(raw?.role || "member").toLowerCase();
    need(role === "member" || role === "admin", 400, "Davet rolü 'admin' veya 'member' olmalı");
    const email = raw?.email ? String(raw.email).trim().toLowerCase() : "";
    if (email) need(validEmail(email), 400, "Geçerli bir davet e-postası girin");
    const hours = Math.max(1, Math.min(720, Number.isFinite(+raw?.expiresHours) ? Math.floor(+raw.expiresHours) : 168));
    const activeCount = q("SELECT COUNT(*) n FROM app_org_invites WHERE scope=? AND org_id=? AND used_by=''").get(scope, orgId).n;
    need(activeCount < MAX_ORG_INVITES, 409, "Bu organizasyonda en fazla 100 aktif davet olabilir");
    const code = "inv_" + randomBytes(6).toString("hex");
    const expiresAt = new Date(Date.now() + hours * 3600 * 1000).toISOString();
    q("INSERT INTO app_org_invites(scope,code,org_id,email,role,created_by,expires_at,used_by,used_at,created) VALUES(?,?,?,?,?,?,?,'','',datetime('now'))")
      .run(scope, code, orgId, email, role, actorUserId, expiresAt);
    return { invite: { code, orgId, email: email || null, role, expiresAt } };
  }

  function listOrgInvites(scope, orgId, actorUserId) {
    need(actorUserId, 401, "Giriş yapın");
    need(validOrgId(orgId), 400, "Geçerli organizasyon kimliği gerekli");
    const mem = getOrgMembership(scope, orgId, actorUserId);
    need(mem && (mem.role === "owner" || mem.role === "admin"), 403, "Davetleri görmek için sahip veya yönetici yetkisi gerekli");
    const nowIso = new Date().toISOString();
    const rows = q("SELECT code, org_id, email, role, expires_at, created FROM app_org_invites WHERE scope=? AND org_id=? AND used_by='' ORDER BY created DESC").all(scope, orgId);
    return rows.filter((r) => r.expires_at > nowIso).map((r) => ({ code: r.code, orgId: r.org_id, email: r.email || null, role: r.role, expiresAt: r.expires_at, createdAt: r.created }));
  }

  function revokeOrgInvite(scope, orgId, actorUserId, code) {
    need(actorUserId, 401, "Giriş yapın");
    need(validOrgId(orgId), 400, "Geçerli organizasyon kimliği gerekli");
    const mem = getOrgMembership(scope, orgId, actorUserId);
    need(mem && (mem.role === "owner" || mem.role === "admin"), 403, "Daveti iptal etmek için sahip veya yönetici yetkisi gerekli");
    const r = q("DELETE FROM app_org_invites WHERE scope=? AND org_id=? AND code=?").run(scope, orgId, String(code || "").trim());
    return { ok: true, deleted: r.changes > 0 };
  }

  function acceptOrgInvite(scope, userId, code) {
    need(userId, 401, "Giriş yapın");
    const cleanCode = String(code || "").trim();
    need(/^inv_[a-f0-9]{12}$/i.test(cleanCode), 400, "Geçersiz davet kodu");
    const inv = q("SELECT * FROM app_org_invites WHERE scope=? AND code=?").get(scope, cleanCode);
    need(inv, 404, "Davet bulunamadı");
    need(!inv.used_by, 410, "Bu davet kodu zaten kullanılmış");
    need(Date.parse(inv.expires_at) > Date.now(), 410, "Bu davet kodunun süresi dolmuş");
    const u = q("SELECT id, email FROM app_users WHERE scope=? AND id=?").get(scope, userId);
    need(u, 401, "Kullanıcı bulunamadı");
    if (inv.email && inv.email.toLowerCase() !== String(u.email || "").toLowerCase()) {
      fail(403, "Bu davet farklı bir e-posta adresine tanımlanmış");
    }
    const existing = q("SELECT 1 FROM app_org_members WHERE scope=? AND org_id=? AND user_id=?").get(scope, inv.org_id, userId);
    need(!existing, 409, "Zaten bu organizasyonun üyesisiniz");
    const memberCount = q("SELECT COUNT(*) n FROM app_org_members WHERE scope=? AND org_id=?").get(scope, inv.org_id).n;
    need(memberCount < MAX_ORG_MEMBERS, 409, "Organizasyon üye sınırına ulaştı");
    if (quotaGuard) quotaGuard({ scope, orgId: inv.org_id, metric: "members" });
    const role = inv.role === "admin" ? "admin" : "member";
    q("INSERT INTO app_org_members(scope,org_id,user_id,role,created,updated) VALUES(?,?,?,?,datetime('now'),datetime('now'))")
      .run(scope, inv.org_id, userId, role);
    q("UPDATE app_org_invites SET used_by=?, used_at=datetime('now') WHERE scope=? AND code=?").run(userId, scope, cleanCode);
    const orgRow = q("SELECT * FROM app_orgs WHERE scope=? AND id=?").get(scope, inv.org_id);
    return { org: pubOrg(orgRow, { role, memberCount: memberCount + 1 }), membership: { orgId: inv.org_id, userId, role } };
  }

  function updateOrgMemberRole(scope, orgId, actorUserId, targetUserId, nextRoleRaw) {
    need(actorUserId, 401, "Giriş yapın");
    need(validOrgId(orgId), 400, "Geçerli organizasyon kimliği gerekli");
    const nextRole = String(nextRoleRaw || "").toLowerCase();
    need(validOrgRole(nextRole), 400, "Geçerli rol 'owner', 'admin' veya 'member' olmalı");
    const actor = getOrgMembership(scope, orgId, actorUserId);
    need(actor && (actor.role === "owner" || actor.role === "admin"), 403, "Rol değiştirmek için sahip veya yönetici yetkisi gerekli");
    const target = q("SELECT * FROM app_org_members WHERE scope=? AND org_id=? AND user_id=?").get(scope, orgId, targetUserId);
    need(target, 404, "Üye bulunamadı");
    if (actor.role === "admin" && (target.role !== "member" || nextRole !== "member")) {
      fail(403, "Yönetici yalnızca üye rolünü yönetebilir; sahip/yönetici ataması için sahip yetkisi gerekli");
    }
    if (target.role === "owner" && nextRole !== "owner") {
      const owners = q("SELECT COUNT(*) n FROM app_org_members WHERE scope=? AND org_id=? AND role='owner'").get(scope, orgId).n;
      need(owners > 1, 409, "Organizasyonun son sahibinin rolü düşürülemez");
    }
    q("UPDATE app_org_members SET role=?, updated=datetime('now') WHERE scope=? AND org_id=? AND user_id=?")
      .run(nextRole, scope, orgId, targetUserId);
    return { ok: true, membership: { orgId, userId: targetUserId, role: nextRole } };
  }

  function removeOrgMember(scope, orgId, actorUserId, targetUserId) {
    need(actorUserId, 401, "Giriş yapın");
    need(validOrgId(orgId), 400, "Geçerli organizasyon kimliği gerekli");
    const actor = getOrgMembership(scope, orgId, actorUserId);
    need(actor, 403, "Bu organizasyonun üyesi değilsiniz");
    const target = q("SELECT * FROM app_org_members WHERE scope=? AND org_id=? AND user_id=?").get(scope, orgId, targetUserId);
    need(target, 404, "Üye bulunamadı");
    const selfLeave = actorUserId === targetUserId;
    if (!selfLeave) {
      if (actor.role === "member") fail(403, "Üye çıkarmak için sahip veya yönetici yetkisi gerekli");
      if (actor.role === "admin" && target.role !== "member") fail(403, "Yönetici yalnızca 'member' rolündeki üyeleri çıkarabilir");
    }
    if (target.role === "owner") {
      const owners = q("SELECT COUNT(*) n FROM app_org_members WHERE scope=? AND org_id=? AND role='owner'").get(scope, orgId).n;
      need(owners > 1, 409, "Organizasyonun son sahibi çıkarılamaz");
    }
    q("DELETE FROM app_org_members WHERE scope=? AND org_id=? AND user_id=?").run(scope, orgId, targetUserId);
    return { ok: true, removed: true };
  }

  function countOrgs(scope) {
    try { return q("SELECT COUNT(*) n FROM app_orgs WHERE scope=?").get(scope)?.n || 0; } catch { return 0; }
  }

  // ---------- KV Deposu (app_data) ----------
  function kvKeys(kvScope) {
    return q("SELECT k, updated FROM app_data WHERE slug=? ORDER BY updated DESC LIMIT ?").all(kvScope, MAX_KV_KEYS);
  }
  function kvGet(kvScope, key) {
    need(validKey(key), 400, "Geçersiz anahtar");
    const r = q("SELECT v, updated FROM app_data WHERE slug=? AND k=?").get(kvScope, key);
    if (!r) return null;
    return { value: safeJsonParse(r.v, null), updated: r.updated };
  }
  function kvSet(kvScope, key, value) {
    need(validKey(key), 400, "Geçersiz anahtar");
    const v = JSON.stringify(value ?? null);
    need(Buffer.byteLength(v, "utf8") <= MAX_VALUE_BYTES, 413, "Değer en fazla 64 KB olabilir");
    const count = q("SELECT COUNT(*) n FROM app_data WHERE slug=?").get(kvScope).n;
    const exists = q("SELECT 1 FROM app_data WHERE slug=? AND k=?").get(kvScope, key);
    need(exists || count < MAX_KV_KEYS, 409, "Bu uygulama en fazla 200 anahtar saklayabilir");
    q("INSERT INTO app_data(slug,k,v,updated) VALUES(?,?,?,datetime('now')) ON CONFLICT(slug,k) DO UPDATE SET v=excluded.v, updated=excluded.updated")
      .run(kvScope, key, v);
    return { ok: true };
  }
  function kvDelete(kvScope, key) {
    need(validKey(key), 400, "Geçersiz anahtar");
    const r = q("DELETE FROM app_data WHERE slug=? AND k=?").run(kvScope, key);
    return { ok: true, deleted: r.changes > 0 };
  }

  // ---------- Yapılandırılmış Koleksiyon CRUD + Satır Bazlı İzolasyon (app_records) ----------
  function listCollections(scope) {
    return q("SELECT collection AS name, COUNT(*) AS count, MAX(updated) AS updated FROM app_records WHERE scope=? GROUP BY collection ORDER BY collection ASC")
      .all(scope);
  }
  function resolveOrgAccess(scope, col, { ownerId = "", orgId = "" }) {
    const orgScoped = Boolean(orgId || isOrgCollection(col));
    if (!orgScoped) return { orgScoped: false, orgId: "", role: "" };
    need(ownerId, 401, "Organizasyon verisine erişmek için giriş yapın");
    need(validOrgId(orgId), 400, "Geçerli organizasyon kimliği (orgId) gerekli");
    const mem = getOrgMembership(scope, orgId, ownerId);
    need(mem, 403, "Bu organizasyonun üyesi değilsiniz");
    return { orgScoped: true, orgId, role: mem.role };
  }

  function listRecords(scope, col, { limit = 200, offset = 0, where = null, ownerId = "", requireOwner = false, orgId = "" } = {}) {
    need(validCollection(col), 400, "Geçersiz koleksiyon adı");
    const orgAcc = resolveOrgAccess(scope, col, { ownerId, orgId });
    const ownerOnly = Boolean(requireOwner || isPrivateCollection(col));
    if (ownerOnly) need(ownerId, 401, "Bu veriye erişmek için uygulama hesabıyla giriş yapın");
    const lim = Math.max(1, Math.min(MAX_LIST_LIMIT, Number.isFinite(+limit) ? Math.floor(+limit) : 200));
    const off = Math.max(0, Number.isFinite(+offset) ? Math.floor(+offset) : 0);
    let rows;
    if (orgAcc.orgScoped && ownerOnly) {
      rows = q("SELECT id, data, owner_id, org_id, created, updated FROM app_records WHERE scope=? AND collection=? AND org_id=? AND owner_id=? ORDER BY created DESC, rowid DESC").all(scope, col, orgAcc.orgId, ownerId);
    } else if (orgAcc.orgScoped) {
      rows = q("SELECT id, data, owner_id, org_id, created, updated FROM app_records WHERE scope=? AND collection=? AND org_id=? ORDER BY created DESC, rowid DESC").all(scope, col, orgAcc.orgId);
    } else if (ownerOnly) {
      rows = q("SELECT id, data, owner_id, org_id, created, updated FROM app_records WHERE scope=? AND collection=? AND org_id='' AND owner_id=? ORDER BY created DESC, rowid DESC").all(scope, col, ownerId);
    } else {
      rows = q("SELECT id, data, owner_id, org_id, created, updated FROM app_records WHERE scope=? AND collection=? AND org_id='' ORDER BY created DESC, rowid DESC").all(scope, col);
    }
    let items = rows.map(toRecordObj);
    if (where && typeof where === "object" && !Array.isArray(where)) {
      items = items.filter((it) => matchesWhere(it, where));
    }
    return { items: items.slice(off, off + lim), total: items.length };
  }
  function getRecord(scope, col, id, { ownerId = "", requireOwner = false, orgId = "" } = {}) {
    need(validCollection(col), 400, "Geçersiz koleksiyon adı");
    need(validRecordId(id), 400, "Geçersiz kayıt kimliği");
    const orgAcc = resolveOrgAccess(scope, col, { ownerId, orgId });
    const ownerOnly = Boolean(requireOwner || isPrivateCollection(col));
    if (ownerOnly) need(ownerId, 401, "Bu veriye erişmek için uygulama hesabıyla giriş yapın");
    const row = q("SELECT id, data, owner_id, org_id, created, updated FROM app_records WHERE scope=? AND collection=? AND id=?").get(scope, col, id);
    if (!row) return null;
    if (orgAcc.orgScoped && row.org_id !== orgAcc.orgId) return null;
    if (!orgAcc.orgScoped && row.org_id) return null;
    if (ownerOnly && row.owner_id !== ownerId) return null;
    return toRecordObj(row);
  }
  function sanitizePayload(raw) {
    need(raw && typeof raw === "object" && !Array.isArray(raw), 400, "Kayıt gövdesi JSON nesnesi olmalı");
    const copy = {};
    for (const [k, v] of Object.entries(raw)) {
      if (k === "__proto__" || k === "constructor" || k === "prototype" || k === "createdAt" || k === "updatedAt" || k === "ownerId" || k === "owner_id" || k === "orgId" || k === "org_id") continue;
      copy[k] = v;
    }
    return copy;
  }
  function createRecord(scope, col, raw, { ownerId = "", requireOwner = false, orgId = "", systemWrite = false } = {}) {
    need(validCollection(col), 400, "Geçersiz koleksiyon adı");
    const orgAcc = systemWrite
      ? { orgScoped: Boolean(orgId || isOrgCollection(col)), orgId: validOrgId(orgId) ? orgId : "", role: "owner" }
      : resolveOrgAccess(scope, col, { ownerId, orgId });
    const ownerOnly = !systemWrite && Boolean(requireOwner || isPrivateCollection(col));
    if (ownerOnly) need(ownerId, 401, "Bu veriye kayıt eklemek için uygulama hesabıyla giriş yapın");
    const copy = sanitizePayload(raw);
    const id = copy.id != null && validRecordId(String(copy.id)) ? String(copy.id) : randomUUID().replace(/-/g, "").slice(0, 20);
    copy.id = id;
    const serialized = JSON.stringify(copy);
    need(Buffer.byteLength(serialized, "utf8") <= MAX_VALUE_BYTES, 413, "Kayıt en fazla 64 KB olabilir");
    const total = q("SELECT COUNT(*) n FROM app_records WHERE scope=?").get(scope).n;
    const exists = q("SELECT owner_id, org_id FROM app_records WHERE scope=? AND collection=? AND id=?").get(scope, col, id);
    if (!systemWrite && exists && orgAcc.orgScoped && exists.org_id !== orgAcc.orgId) {
      fail(403, "Bu kayıt başka bir organizasyona ait");
    }
    if (!systemWrite && exists && !orgAcc.orgScoped && exists.org_id) {
      fail(403, "Bu kayıt bir organizasyona ait");
    }
    if (!systemWrite && exists && !orgAcc.orgScoped && exists.owner_id && exists.owner_id !== (ownerId || "")) {
      fail(403, "Yalnızca kendi kaydınızı değiştirebilirsiniz");
    }
    if (!systemWrite && exists && orgAcc.orgScoped) {
      const privileged = orgAcc.role === "owner" || orgAcc.role === "admin";
      if (!privileged && exists.owner_id && exists.owner_id !== ownerId) {
        fail(403, "Üye yalnızca kendi oluşturduğu kaydı güncelleyebilir");
      }
    }
    need(exists || total < MAX_RECORDS_PER_SCOPE, 409, "Bu uygulama en fazla 2000 kayıt saklayabilir");
    if (!exists && orgAcc.orgScoped && orgAcc.orgId && quotaGuard) {
      quotaGuard({ scope, orgId: orgAcc.orgId, metric: "records" });
    }
    const finalOwner = exists ? (exists.owner_id || ownerId || "") : (ownerId || "");
    const finalOrg = orgAcc.orgScoped ? orgAcc.orgId : (exists?.org_id || "");
    if (exists) {
      q("UPDATE app_records SET data=?, owner_id=?, org_id=?, updated=datetime('now') WHERE scope=? AND collection=? AND id=?").run(serialized, finalOwner, finalOrg, scope, col, id);
    } else {
      q("INSERT INTO app_records(scope,collection,id,data,owner_id,org_id,created,updated) VALUES(?,?,?,?,?,?,datetime('now'),datetime('now'))")
        .run(scope, col, id, serialized, finalOwner, finalOrg);
    }
    if (systemWrite) {
      const row = q("SELECT id, data, owner_id, org_id, created, updated FROM app_records WHERE scope=? AND collection=? AND id=?").get(scope, col, id);
      return row ? toRecordObj(row) : null;
    }
    return getRecord(scope, col, id, { ownerId: finalOwner, requireOwner: ownerOnly, orgId: finalOrg });
  }
  function updateRecord(scope, col, id, patch, { ownerId = "", requireOwner = false, orgId = "" } = {}) {
    need(validCollection(col), 400, "Geçersiz koleksiyon adı");
    need(validRecordId(id), 400, "Geçersiz kayıt kimliği");
    const orgAcc = resolveOrgAccess(scope, col, { ownerId, orgId });
    const ownerOnly = Boolean(requireOwner || isPrivateCollection(col));
    if (ownerOnly) need(ownerId, 401, "Bu veriyi güncellemek için uygulama hesabıyla giriş yapın");
    const row = q("SELECT data, owner_id, org_id FROM app_records WHERE scope=? AND collection=? AND id=?").get(scope, col, id);
    if (!row) return null;
    if (orgAcc.orgScoped) {
      if (row.org_id !== orgAcc.orgId) fail(403, "Bu kayıt başka bir organizasyona ait");
      const privileged = orgAcc.role === "owner" || orgAcc.role === "admin";
      if (!privileged && row.owner_id && row.owner_id !== ownerId) {
        fail(403, "Üye yalnızca kendi oluşturduğu kaydı güncelleyebilir");
      }
    } else if (row.org_id) {
      fail(403, "Bu kayıt bir organizasyona ait");
    } else if (row.owner_id && row.owner_id !== (ownerId || "")) {
      fail(403, "Yalnızca kendi kaydınızı değiştirebilirsiniz");
    }
    const current = safeJsonParse(row.data, {}) || {};
    const cleanPatch = sanitizePayload(patch);
    delete cleanPatch.id;
    const merged = { ...(typeof current === "object" && !Array.isArray(current) ? current : {}), ...cleanPatch, id };
    const serialized = JSON.stringify(merged);
    need(Buffer.byteLength(serialized, "utf8") <= MAX_VALUE_BYTES, 413, "Kayıt en fazla 64 KB olabilir");
    q("UPDATE app_records SET data=?, updated=datetime('now') WHERE scope=? AND collection=? AND id=?").run(serialized, scope, col, id);
    return getRecord(scope, col, id, { ownerId: ownerId || row.owner_id || "", requireOwner: ownerOnly, orgId: orgAcc.orgId });
  }
  function deleteRecord(scope, col, id, { ownerId = "", requireOwner = false, orgId = "" } = {}) {
    need(validCollection(col), 400, "Geçersiz koleksiyon adı");
    need(validRecordId(id), 400, "Geçersiz kayıt kimliği");
    const orgAcc = resolveOrgAccess(scope, col, { ownerId, orgId });
    const ownerOnly = Boolean(requireOwner || isPrivateCollection(col));
    if (ownerOnly) need(ownerId, 401, "Bu veriyi silmek için uygulama hesabıyla giriş yapın");
    const row = q("SELECT owner_id, org_id FROM app_records WHERE scope=? AND collection=? AND id=?").get(scope, col, id);
    if (!row) return { ok: true, deleted: false };
    if (orgAcc.orgScoped) {
      if (row.org_id !== orgAcc.orgId) fail(403, "Bu kayıt başka bir organizasyona ait");
      const privileged = orgAcc.role === "owner" || orgAcc.role === "admin";
      if (!privileged && row.owner_id && row.owner_id !== ownerId) {
        fail(403, "Üye yalnızca kendi oluşturduğu kaydı silebilir");
      }
    } else if (row.org_id) {
      fail(403, "Bu kayıt bir organizasyona ait");
    } else if (row.owner_id && row.owner_id !== (ownerId || "")) {
      fail(403, "Yalnızca kendi kaydınızı silebilirsiniz");
    }
    const r = q("DELETE FROM app_records WHERE scope=? AND collection=? AND id=?").run(scope, col, id);
    return { ok: true, deleted: r.changes > 0 };
  }
  function clearCollection(scope, col, { ownerId = "", requireOwner = false, orgId = "" } = {}) {
    need(validCollection(col), 400, "Geçersiz koleksiyon adı");
    const orgAcc = resolveOrgAccess(scope, col, { ownerId, orgId });
    if (orgAcc.orgScoped) {
      const privileged = orgAcc.role === "owner" || orgAcc.role === "admin";
      const r = privileged
        ? q("DELETE FROM app_records WHERE scope=? AND collection=? AND org_id=?").run(scope, col, orgAcc.orgId)
        : q("DELETE FROM app_records WHERE scope=? AND collection=? AND org_id=? AND owner_id=?").run(scope, col, orgAcc.orgId, ownerId);
      return { ok: true, deletedCount: r.changes };
    }
    const ownerOnly = Boolean(requireOwner || isPrivateCollection(col));
    if (ownerOnly) {
      need(ownerId, 401, "Bu veriyi temizlemek için uygulama hesabıyla giriş yapın");
      const r = q("DELETE FROM app_records WHERE scope=? AND collection=? AND org_id='' AND owner_id=?").run(scope, col, ownerId);
      return { ok: true, deletedCount: r.changes };
    }
    if (ownerId) {
      const r = q("DELETE FROM app_records WHERE scope=? AND collection=? AND org_id='' AND (owner_id='' OR owner_id=?)").run(scope, col, ownerId);
      return { ok: true, deletedCount: r.changes };
    }
    const r = q("DELETE FROM app_records WHERE scope=? AND collection=? AND org_id='' AND owner_id=''").run(scope, col);
    return { ok: true, deletedCount: r.changes };
  }

  function countRecords(scope) {
    try { return q("SELECT COUNT(*) n FROM app_records WHERE scope=?").get(scope)?.n || 0; } catch { return 0; }
  }

  function parseWhereParam(raw) {
    if (!raw) return null;
    const parsed = safeJsonParse(raw, null);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : null;
  }

  function writeJson(res, code, obj) {
    res.writeHead(code, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" });
    res.end(JSON.stringify(obj));
  }

  function errCodeMsg(e) {
    const code = (HttpErr && e instanceof HttpErr)
      ? e.code
      : (e?.status >= 400 && e?.status < 600 ? e.status : (e?.code >= 400 && e?.code < 600 ? e.code : 500));
    const msg = (HttpErr && e instanceof HttpErr) || (e?.status >= 400 && e?.status < 600) || (e?.code >= 400 && e?.code < 600)
      ? e.message
      : "Sunucu hatası";
    return { code, msg };
  }

  // Yayındaki uygulamalar için /_auth/... HTTP işleyicisi
  async function serveAppAuth(req, res, app, subParts, { readBody }) {
    const scope = "pub:" + app.slug;
    try {
      const action = String(subParts[0] || "").toLowerCase();
      if (subParts.length !== 1) return writeJson(res, 404, { error: "Bulunamadı" });
      if (action === "register") {
        if (req.method !== "POST") return writeJson(res, 405, { error: "Yöntem desteklenmiyor" });
        if (useAi && clientIp) useAi("auth:" + clientIp(req), 200, false);
        const body = await readBody(req);
        return writeJson(res, 201, registerAppUser(scope, body));
      }
      if (action === "login") {
        if (req.method !== "POST") return writeJson(res, 405, { error: "Yöntem desteklenmiyor" });
        if (useAi && clientIp) useAi("auth:" + clientIp(req), 200, false);
        const body = await readBody(req);
        return writeJson(res, 200, loginAppUser(scope, body));
      }
      if (action === "me") {
        const appUser = getAppUserByToken(scope, bearerToken(req));
        need(appUser, 401, "Geçersiz veya süresi dolmuş oturum");
        if (req.method === "GET") return writeJson(res, 200, { user: appUser });
        if (req.method === "PATCH" || req.method === "PUT") {
          const body = await readBody(req);
          return writeJson(res, 200, { user: updateAppUserProfile(scope, appUser.id, body) });
        }
        return writeJson(res, 405, { error: "Yöntem desteklenmiyor" });
      }
      if (action === "logout") {
        if (req.method !== "POST") return writeJson(res, 405, { error: "Yöntem desteklenmiyor" });
        const appUser = getAppUserByToken(scope, bearerToken(req));
        if (appUser) logoutAllAppUserSessions(scope, appUser.id);
        return writeJson(res, 200, { ok: true });
      }
      if (action === "change-password") {
        if (req.method !== "POST") return writeJson(res, 405, { error: "Yöntem desteklenmiyor" });
        if (useAi && clientIp) useAi("auth:" + clientIp(req), 200, false);
        const appUser = getAppUserByToken(scope, bearerToken(req));
        need(appUser, 401, "Geçersiz veya süresi dolmuş oturum");
        const body = await readBody(req);
        return writeJson(res, 200, changeAppUserPassword(scope, appUser.id, body));
      }
      if (action === "reset-request") {
        if (req.method !== "POST") return writeJson(res, 405, { error: "Yöntem desteklenmiyor" });
        if (useAi && clientIp) useAi("auth-rst:" + clientIp(req), 60, false);
        const body = await readBody(req);
        // Kamuya açık canlı uç noktada kod asla yanıta eklenmez
        return writeJson(res, 200, requestAppPasswordReset(scope, body, { exposeCode: false }));
      }
      if (action === "reset-confirm") {
        if (req.method !== "POST") return writeJson(res, 405, { error: "Yöntem desteklenmiyor" });
        if (useAi && clientIp) useAi("auth-rst:" + clientIp(req), 60, false);
        const body = await readBody(req);
        return writeJson(res, 200, confirmAppPasswordReset(scope, body));
      }
      return writeJson(res, 404, { error: "Bulunamadı" });
    } catch (e) {
      const { code, msg } = errCodeMsg(e);
      return writeJson(res, code, { error: msg });
    }
  }

  // Yayındaki uygulamalar için /_org/... HTTP işleyicisi
  async function serveAppOrg(req, res, app, subParts, { readBody }) {
    const scope = "pub:" + app.slug;
    try {
      const appUser = getAppUserByToken(scope, bearerToken(req));
      need(appUser, 401, "Organizasyon işlemleri için uygulama hesabıyla giriş yapın");
      if (!subParts.length || !subParts[0]) {
        if (req.method === "GET") return writeJson(res, 200, { orgs: listUserOrgs(scope, appUser.id) });
        if (req.method === "POST") {
          if (useAi && clientIp) useAi("org:" + clientIp(req), 120, false);
          const body = await readBody(req);
          return writeJson(res, 201, createOrg(scope, appUser.id, body));
        }
        return writeJson(res, 405, { error: "Yöntem desteklenmiyor" });
      }
      if (subParts.length === 1 && String(subParts[0]).toLowerCase() === "accept") {
        if (req.method !== "POST") return writeJson(res, 405, { error: "Yöntem desteklenmiyor" });
        if (useAi && clientIp) useAi("org:" + clientIp(req), 120, false);
        const body = await readBody(req);
        return writeJson(res, 200, acceptOrgInvite(scope, appUser.id, body?.code));
      }
      const orgId = decodeURIComponent(subParts[0]);
      const section = String(subParts[1] || "").toLowerCase();
      if (section === "members") {
        if (subParts.length === 2) {
          if (req.method !== "GET") return writeJson(res, 405, { error: "Yöntem desteklenmiyor" });
          return writeJson(res, 200, { members: listOrgMembers(scope, orgId, appUser.id) });
        }
        if (subParts.length === 3) {
          const targetId = decodeURIComponent(subParts[2]);
          if (req.method === "PATCH" || req.method === "PUT") {
            const body = await readBody(req);
            return writeJson(res, 200, updateOrgMemberRole(scope, orgId, appUser.id, targetId, body?.role));
          }
          if (req.method === "DELETE") {
            return writeJson(res, 200, removeOrgMember(scope, orgId, appUser.id, targetId));
          }
          return writeJson(res, 405, { error: "Yöntem desteklenmiyor" });
        }
      }
      if (section === "invites") {
        if (subParts.length === 2) {
          if (req.method === "GET") return writeJson(res, 200, { invites: listOrgInvites(scope, orgId, appUser.id) });
          if (req.method === "POST") {
            if (useAi && clientIp) useAi("org-inv:" + clientIp(req), 120, false);
            const body = await readBody(req);
            return writeJson(res, 201, createOrgInvite(scope, orgId, appUser.id, body));
          }
          return writeJson(res, 405, { error: "Yöntem desteklenmiyor" });
        }
        if (subParts.length === 3) {
          const code = decodeURIComponent(subParts[2]);
          if (req.method === "DELETE") return writeJson(res, 200, revokeOrgInvite(scope, orgId, appUser.id, code));
          return writeJson(res, 405, { error: "Yöntem desteklenmiyor" });
        }
      }
      return writeJson(res, 404, { error: "Bulunamadı" });
    } catch (e) {
      const { code, msg } = errCodeMsg(e);
      return writeJson(res, code, { error: msg, ...(e?.code === "QUOTA_EXCEEDED" ? { code: "QUOTA_EXCEEDED" } : {}) });
    }
  }

  // Yayındaki uygulamalar için /_api/... HTTP işleyicisi
  async function serveAppApi(req, res, app, subParts, { readBody }) {
    const scope = "pub:" + app.slug;
    try {
      const urlObj = new URL(req.url || "/", "http://local");
      const appUser = getAppUserByToken(scope, bearerToken(req));
      if (!subParts.length || !subParts[0]) {
        if (req.method !== "GET") return writeJson(res, 405, { error: "Yöntem desteklenmiyor" });
        return writeJson(res, 200, { collections: listCollections(scope) });
      }
      const col = decodeURIComponent(subParts[0]);
      const requireOwner = urlObj.searchParams.get("mine") === "1" || req.headers["x-gm-mine"] === "1" || isPrivateCollection(col);
      const orgId = String(urlObj.searchParams.get("orgId") || req.headers["x-gm-org"] || "").trim();
      const access = { ownerId: appUser?.id || "", requireOwner, orgId };
      if (subParts.length === 1) {
        if (req.method === "GET") {
          const where = parseWhereParam(urlObj.searchParams.get("where"));
          const resData = listRecords(scope, col, {
            limit: urlObj.searchParams.get("limit"),
            offset: urlObj.searchParams.get("offset"),
            where,
            ...access,
          });
          return writeJson(res, 200, resData);
        }
        if (req.method === "POST") {
          if (useAi && clientIp) useAi("db:" + clientIp(req), 3000, false);
          const body = await readBody(req);
          const item = createRecord(scope, col, body, access);
          return writeJson(res, 201, { item });
        }
        if (req.method === "DELETE") {
          if (useAi && clientIp) useAi("db:" + clientIp(req), 3000, false);
          return writeJson(res, 200, clearCollection(scope, col, access));
        }
        return writeJson(res, 405, { error: "Yöntem desteklenmiyor" });
      }
      if (subParts.length === 2) {
        const id = decodeURIComponent(subParts[1]);
        if (req.method === "GET") {
          const item = getRecord(scope, col, id, access);
          return item ? writeJson(res, 200, { item }) : writeJson(res, 404, { error: "Kayıt bulunamadı" });
        }
        if (req.method === "PUT" || req.method === "PATCH") {
          if (useAi && clientIp) useAi("db:" + clientIp(req), 3000, false);
          const body = await readBody(req);
          const item = updateRecord(scope, col, id, body, access);
          return item ? writeJson(res, 200, { item }) : writeJson(res, 404, { error: "Kayıt bulunamadı" });
        }
        if (req.method === "DELETE") {
          if (useAi && clientIp) useAi("db:" + clientIp(req), 3000, false);
          const r = deleteRecord(scope, col, id, access);
          return r.deleted ? writeJson(res, 200, r) : writeJson(res, 404, { error: "Kayıt bulunamadı" });
        }
        return writeJson(res, 405, { error: "Yöntem desteklenmiyor" });
      }
      return writeJson(res, 404, { error: "Bulunamadı" });
    } catch (e) {
      const { code, msg } = errCodeMsg(e);
      return writeJson(res, code, { error: msg, ...(e?.code === "QUOTA_EXCEEDED" ? { code: "QUOTA_EXCEEDED" } : {}) });
    }
  }

  // Yayındaki /_data için DELETE dahil KV işleyicisi
  async function serveAppData(req, res, app, key, { readBody }) {
    try {
      if (!key) {
        if (req.method !== "GET") return writeJson(res, 405, { error: "Yöntem desteklenmiyor" });
        return writeJson(res, 200, { keys: kvKeys(app.slug) });
      }
      const decodedKey = decodeURIComponent(key);
      if (req.method === "GET") {
        const hit = kvGet(app.slug, decodedKey);
        return hit ? writeJson(res, 200, hit) : writeJson(res, 404, { error: "Yok" });
      }
      if (req.method === "PUT") {
        if (useAi && clientIp) useAi("d:" + clientIp(req), 3000, false);
        const body = await readBody(req);
        return writeJson(res, 200, kvSet(app.slug, decodedKey, body?.value ?? null));
      }
      if (req.method === "DELETE") {
        if (useAi && clientIp) useAi("d:" + clientIp(req), 3000, false);
        const r = kvDelete(app.slug, decodedKey);
        return r.deleted ? writeJson(res, 200, r) : writeJson(res, 404, { error: "Yok" });
      }
      return writeJson(res, 405, { error: "Yöntem desteklenmiyor" });
    } catch (e) {
      const { code, msg } = errCodeMsg(e);
      return writeJson(res, code, { error: msg, ...(e?.code === "QUOTA_EXCEEDED" ? { code: "QUOTA_EXCEEDED" } : {}) });
    }
  }

  // ---------- Stüdyo Önizleme Canlı Arka Uç + Son Kullanıcı Auth Uç Noktaları ----------
  const previewScope = (user, req, url) => {
    const raw = req?.headers?.["x-gm-app-scope"] || url?.searchParams?.get("scope") || "draft";
    const part = cleanScopeHeader(raw);
    return `prev:${user.id}:${part}`;
  };
  const previewAppUser = (scope, req) => {
    const tok = String(req?.headers?.["x-gm-app-token"] || "").trim();
    return tok ? getAppUserByToken(scope, tok) : null;
  };
  const previewAccess = (scope, col, req, url) => {
    const appUser = previewAppUser(scope, req);
    const requireOwner = url?.searchParams?.get("mine") === "1" || req?.headers?.["x-gm-mine"] === "1" || isPrivateCollection(col);
    const orgId = String(url?.searchParams?.get("orgId") || req?.headers?.["x-gm-org"] || "").trim();
    return { ownerId: appUser?.id || "", requireOwner, orgId };
  };

  if (route) {
    // Önizleme son kullanıcı auth
    route("POST", "/api/gmdb/preview/auth/register", ({ user, req, url, body }) => {
      need(user, 401, "Giriş yapın");
      return registerAppUser(previewScope(user, req, url), body);
    });
    route("POST", "/api/gmdb/preview/auth/login", ({ user, req, url, body }) => {
      need(user, 401, "Giriş yapın");
      return loginAppUser(previewScope(user, req, url), body);
    });
    route("GET", "/api/gmdb/preview/auth/me", ({ user, req, url }) => {
      need(user, 401, "Giriş yapın");
      const appUser = previewAppUser(previewScope(user, req, url), req);
      need(appUser, 401, "Geçersiz veya süresi dolmuş oturum");
      return { user: appUser };
    });
    route("PATCH", "/api/gmdb/preview/auth/me", ({ user, req, url, body }) => {
      need(user, 401, "Giriş yapın");
      const scope = previewScope(user, req, url);
      const appUser = previewAppUser(scope, req);
      need(appUser, 401, "Geçersiz veya süresi dolmuş oturum");
      return { user: updateAppUserProfile(scope, appUser.id, body) };
    });
    route("POST", "/api/gmdb/preview/auth/logout", ({ user, req, url }) => {
      need(user, 401, "Giriş yapın");
      const scope = previewScope(user, req, url);
      const appUser = previewAppUser(scope, req);
      if (appUser) logoutAllAppUserSessions(scope, appUser.id);
      return { ok: true };
    });
    route("POST", "/api/gmdb/preview/auth/change-password", ({ user, req, url, body }) => {
      need(user, 401, "Giriş yapın");
      const scope = previewScope(user, req, url);
      const appUser = previewAppUser(scope, req);
      need(appUser, 401, "Geçersiz veya süresi dolmuş oturum");
      return changeAppUserPassword(scope, appUser.id, body);
    });
    route("POST", "/api/gmdb/preview/auth/reset-request", ({ user, req, url, body }) => {
      need(user, 401, "Giriş yapın");
      // Önizleme yalnızca yetkili geliştiriciye test kodu döndürür
      return requestAppPasswordReset(previewScope(user, req, url), body, { exposeCode: true });
    });
    route("POST", "/api/gmdb/preview/auth/reset-confirm", ({ user, req, url, body }) => {
      need(user, 401, "Giriş yapın");
      return confirmAppPasswordReset(previewScope(user, req, url), body);
    });

    // Önizleme Organizasyon / RBAC / Davetler
    route("GET", "/api/gmdb/preview/orgs", ({ user, req, url }) => {
      need(user, 401, "Giriş yapın");
      const scope = previewScope(user, req, url);
      const appUser = previewAppUser(scope, req);
      need(appUser, 401, "Önce uygulama hesabıyla giriş yapın");
      return { orgs: listUserOrgs(scope, appUser.id) };
    });
    route("POST", "/api/gmdb/preview/orgs", ({ user, req, url, body }) => {
      need(user, 401, "Giriş yapın");
      const scope = previewScope(user, req, url);
      const appUser = previewAppUser(scope, req);
      need(appUser, 401, "Önce uygulama hesabıyla giriş yapın");
      return createOrg(scope, appUser.id, body);
    });
    route("POST", "/api/gmdb/preview/orgs/accept", ({ user, req, url, body }) => {
      need(user, 401, "Giriş yapın");
      const scope = previewScope(user, req, url);
      const appUser = previewAppUser(scope, req);
      need(appUser, 401, "Önce uygulama hesabıyla giriş yapın");
      return acceptOrgInvite(scope, appUser.id, body?.code);
    });
    route("GET", "/api/gmdb/preview/orgs/:orgId/members", ({ user, req, url, params }) => {
      need(user, 401, "Giriş yapın");
      const scope = previewScope(user, req, url);
      const appUser = previewAppUser(scope, req);
      need(appUser, 401, "Önce uygulama hesabıyla giriş yapın");
      return { members: listOrgMembers(scope, decodeURIComponent(params.orgId), appUser.id) };
    });
    route("PATCH", "/api/gmdb/preview/orgs/:orgId/members/:userId", ({ user, req, url, params, body }) => {
      need(user, 401, "Giriş yapın");
      const scope = previewScope(user, req, url);
      const appUser = previewAppUser(scope, req);
      need(appUser, 401, "Önce uygulama hesabıyla giriş yapın");
      return updateOrgMemberRole(scope, decodeURIComponent(params.orgId), appUser.id, decodeURIComponent(params.userId), body?.role);
    });
    route("DELETE", "/api/gmdb/preview/orgs/:orgId/members/:userId", ({ user, req, url, params }) => {
      need(user, 401, "Giriş yapın");
      const scope = previewScope(user, req, url);
      const appUser = previewAppUser(scope, req);
      need(appUser, 401, "Önce uygulama hesabıyla giriş yapın");
      return removeOrgMember(scope, decodeURIComponent(params.orgId), appUser.id, decodeURIComponent(params.userId));
    });
    route("GET", "/api/gmdb/preview/orgs/:orgId/invites", ({ user, req, url, params }) => {
      need(user, 401, "Giriş yapın");
      const scope = previewScope(user, req, url);
      const appUser = previewAppUser(scope, req);
      need(appUser, 401, "Önce uygulama hesabıyla giriş yapın");
      return { invites: listOrgInvites(scope, decodeURIComponent(params.orgId), appUser.id) };
    });
    route("POST", "/api/gmdb/preview/orgs/:orgId/invites", ({ user, req, url, params, body }) => {
      need(user, 401, "Giriş yapın");
      const scope = previewScope(user, req, url);
      const appUser = previewAppUser(scope, req);
      need(appUser, 401, "Önce uygulama hesabıyla giriş yapın");
      return createOrgInvite(scope, decodeURIComponent(params.orgId), appUser.id, body);
    });
    route("DELETE", "/api/gmdb/preview/orgs/:orgId/invites/:code", ({ user, req, url, params }) => {
      need(user, 401, "Giriş yapın");
      const scope = previewScope(user, req, url);
      const appUser = previewAppUser(scope, req);
      need(appUser, 401, "Önce uygulama hesabıyla giriş yapın");
      return revokeOrgInvite(scope, decodeURIComponent(params.orgId), appUser.id, decodeURIComponent(params.code));
    });

    // Önizleme KV
    route("GET", "/api/gmdb/preview/data", ({ user, req, url }) => {
      need(user, 401, "Giriş yapın");
      return { keys: kvKeys(previewScope(user, req, url)) };
    });
    route("GET", "/api/gmdb/preview/data/:key", ({ user, req, url, params }) => {
      need(user, 401, "Giriş yapın");
      const hit = kvGet(previewScope(user, req, url), decodeURIComponent(params.key));
      if (!hit) fail(404, "Yok");
      return hit;
    });
    route("PUT", "/api/gmdb/preview/data/:key", ({ user, req, url, params, body }) => {
      need(user, 401, "Giriş yapın");
      return kvSet(previewScope(user, req, url), decodeURIComponent(params.key), body?.value ?? null);
    });
    route("DELETE", "/api/gmdb/preview/data/:key", ({ user, req, url, params }) => {
      need(user, 401, "Giriş yapın");
      return kvDelete(previewScope(user, req, url), decodeURIComponent(params.key));
    });

    // Önizleme Koleksiyon CRUD + Satır & Organizasyon İzolasyonu
    route("GET", "/api/gmdb/preview/collections", ({ user, req, url }) => {
      need(user, 401, "Giriş yapın");
      return { collections: listCollections(previewScope(user, req, url)) };
    });
    route("GET", "/api/gmdb/preview/collections/:col", ({ user, req, url, params }) => {
      need(user, 401, "Giriş yapın");
      const scope = previewScope(user, req, url);
      const col = decodeURIComponent(params.col);
      return listRecords(scope, col, {
        limit: url?.searchParams?.get("limit"),
        offset: url?.searchParams?.get("offset"),
        where: parseWhereParam(url?.searchParams?.get("where")),
        ...previewAccess(scope, col, req, url),
      });
    });
    route("POST", "/api/gmdb/preview/collections/:col", ({ user, req, url, params, body }) => {
      need(user, 401, "Giriş yapın");
      const scope = previewScope(user, req, url);
      const col = decodeURIComponent(params.col);
      return { item: createRecord(scope, col, body, previewAccess(scope, col, req, url)) };
    });
    route("DELETE", "/api/gmdb/preview/collections/:col", ({ user, req, url, params }) => {
      need(user, 401, "Giriş yapın");
      const scope = previewScope(user, req, url);
      const col = decodeURIComponent(params.col);
      return clearCollection(scope, col, previewAccess(scope, col, req, url));
    });
    route("GET", "/api/gmdb/preview/collections/:col/:id", ({ user, req, url, params }) => {
      need(user, 401, "Giriş yapın");
      const scope = previewScope(user, req, url);
      const col = decodeURIComponent(params.col);
      const id = decodeURIComponent(params.id);
      const item = getRecord(scope, col, id, previewAccess(scope, col, req, url));
      if (!item) fail(404, "Kayıt bulunamadı");
      return { item };
    });
    route("PUT", "/api/gmdb/preview/collections/:col/:id", ({ user, req, url, params, body }) => {
      need(user, 401, "Giriş yapın");
      const scope = previewScope(user, req, url);
      const col = decodeURIComponent(params.col);
      const id = decodeURIComponent(params.id);
      const item = updateRecord(scope, col, id, body, previewAccess(scope, col, req, url));
      if (!item) fail(404, "Kayıt bulunamadı");
      return { item };
    });
    route("PATCH", "/api/gmdb/preview/collections/:col/:id", ({ user, req, url, params, body }) => {
      need(user, 401, "Giriş yapın");
      const scope = previewScope(user, req, url);
      const col = decodeURIComponent(params.col);
      const id = decodeURIComponent(params.id);
      const item = updateRecord(scope, col, id, body, previewAccess(scope, col, req, url));
      if (!item) fail(404, "Kayıt bulunamadı");
      return { item };
    });
    route("DELETE", "/api/gmdb/preview/collections/:col/:id", ({ user, req, url, params }) => {
      need(user, 401, "Giriş yapın");
      const scope = previewScope(user, req, url);
      const col = decodeURIComponent(params.col);
      const id = decodeURIComponent(params.id);
      const r = deleteRecord(scope, col, id, previewAccess(scope, col, req, url));
      if (!r.deleted) fail(404, "Kayıt bulunamadı");
      return r;
    });
  }

  return {
    registerAppUser,
    loginAppUser,
    getAppUserByToken,
    updateAppUserProfile,
    logoutAllAppUserSessions,
    changeAppUserPassword,
    requestAppPasswordReset,
    confirmAppPasswordReset,
    countAppUsers,
    getOrgMembership,
    listUserOrgs,
    createOrg,
    listOrgMembers,
    createOrgInvite,
    listOrgInvites,
    revokeOrgInvite,
    acceptOrgInvite,
    updateOrgMemberRole,
    removeOrgMember,
    countOrgs,
    kvKeys,
    kvGet,
    kvSet,
    kvDelete,
    listCollections,
    listRecords,
    getRecord,
    createRecord,
    updateRecord,
    deleteRecord,
    clearCollection,
    countRecords,
    serveAppAuth,
    serveAppOrg,
    serveAppApi,
    serveAppData,
    setQuotaGuard,
    publishedBackendScript,
  };
}
