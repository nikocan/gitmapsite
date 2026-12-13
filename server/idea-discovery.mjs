import { hubDay, nextHubRun } from "./hub-schedule.mjs";

const LIMIT = 30, DAY = 864e5, AT = "09:00", LEASE = 300_000;
const schedule = {schedule:"gunluk",at:AT,timeZone:"Europe/Istanbul"};
const clean = (x,n=190) => typeof x === "string" ? x.replace(/[<>\u0000-\u001f\u007f]/g," ").replace(/\s+/g," ").trim().slice(0,n) : "";
const canon = x => String(x).toLocaleLowerCase("en").normalize("NFKD").replace(/\p{M}/gu,"").replace(/[^a-z0-9]+/g," ").trim();
const categories = [
 ["ticaret","E-ticaret",/shop|sell|cart|store|commerce|product catalogue|marketplace|ürün|satış/i,["Koleksiyon","Ürün detayı","Sepet"],"Müşteri ürünü hızla bulup seçmek ister."],
 ["sosyal","Sosyal ve arkadaşlık",/social|friend|community|dating|event|connect|chat|arkadaş|topluluk/i,["Akış","Profil","Katılım"],"Kullanıcı ilgi alanına uygun bir kişi veya etkinliği keşfeder."],
 ["is","İşletme ve üretkenlik",/invoice|project|workflow|task|manage|dashboard|schedule|plan|work|crm|not(e|ion)|organize/i,["Günlük durum","İş detayı","Sonraki adım"],"Ekip bekleyen işleri ve bir sonraki adımı görmek ister."],
 ["oyun","Oyun",/game|puzzle|pixel|arcade|oyun|level/i,["Lobi","Görev","Sonuç"],"Oyuncu kısa bir oturumda hedefi anlayıp ilerlemesini görür."],
 ["egitim","Eğitim",/learn|study|teach|class|student|flashcard|course|read|education/i,["Dersler","Alıştırma","İlerleme"],"Öğrenci kaldığı dersi açıp kısa bir alıştırma yapmak ister."],
 ["kesfet","Seyahat ve konum",/map|travel|hotel|booki|route|location|local|geograph/i,["Harita","Yer detayı","Kaydedilenler"],"Kullanıcı yakın seçenekleri karşılaştırıp birini kaydeder."],
 ["medya","Yaratıcı araçlar",/image|video|audio|music|photo|design|draw|editor|create/i,["Kütüphane","Çalışma alanı","Önizleme"],"Üretici tek bir ekranda içerik seçip çıktısını görmek ister."],
 ["arac","Yazılım ve araçlar",/./,["Başlangıç","Çalışma alanı","Sonuç"],"Kullanıcı ilk işi kurup sonucunu hızlıca görmek ister."],
];
const accent = ["#f0a67f","#a1ddcb","#c7b8ff","#efafcf","#e7db82","#91c7ff","#ffd298","#b8e4a3"];
function shortTitle(raw) {return clean(raw).replace(/^(show hn|launch hn)\s*:\s*/i,"").trim();}
function candidateFromStory(story,at) {
 if(!story||!Number.isSafeInteger(story.id)||story.id<1||story.type!=="story"||story.dead||story.deleted||!Number.isFinite(story.time))return null;
 const t=story.time*1000;
 if(t>at+60000||t<at-14*DAY)return null;
 const title=shortTitle(story.title);
 let identity="hn:"+story.id;
 // URL is evidence only. Only its canonical GitHub path is used for cross-source deduplication.
 try {const u=new URL(story.url);if(u.hostname==="github.com"&&/^\/[a-z0-9-]+\/[a-z0-9_.-]+\/?$/i.test(u.pathname))identity="gh:"+u.pathname.slice(1).replace(/\/$/,"").toLowerCase();} catch{}
 return title?{identity,title,time:t,signal:Math.max(0,Math.min(500,Number(story.score)||0)),source:"Hacker News",url:"https://news.ycombinator.com/item?id="+story.id}:null;
}
function candidateFromRepo(repo,at) {
 const t=Date.parse(repo?.created_at);
 if(!Number.isFinite(t)||t>at+60000||t<at-14*DAY||repo.fork||repo.private||repo.archived||!/^[a-z0-9-]+\/[a-z0-9_.-]+$/i.test(String(repo.full_name)))return null;
 const title=clean(repo.name,95), description=clean(repo.description);
 if(!title||!description)return null;
 return {identity:"gh:"+repo.full_name.toLowerCase(),title,description,time:t,signal:Math.max(0,Math.min(500,Number(repo.stargazers_count)||0)),source:"GitHub",url:"https://github.com/"+repo.full_name};
}
async function json(fetcher,url){
 const res=await fetcher(url,{headers:{"User-Agent":"Gitmapp-Daily-Ideas","Accept":"application/json"},signal:AbortSignal.timeout(6500),redirect:"error"});
 if(!res.ok)throw new Error("Kaynak yanıt vermedi: "+res.status);
 const declared=+(res.headers?.get("content-length")||0);
 if(declared>1_500_000)throw new Error("Kaynak sınırı aşıldı.");
 const raw=await res.text();
 if(raw.length>1_500_000)throw new Error("Kaynak sınırı aşıldı.");
 return JSON.parse(raw);
}
export async function collectSignals({fetcher=fetch,at=Date.now()}={}){
 const days=new Date(at-14*DAY).toISOString().slice(0,10);
 const params=new URLSearchParams({q:`created:>=${days} stars:>=2 archived:false fork:false`,sort:"stars",order:"desc",per_page:"60"});
 const hn=async()=>{
  const ids=await json(fetcher,"https://hacker-news.firebaseio.com/v0/showstories.json");
  if(!Array.isArray(ids))throw new Error("Liste alınamadı.");
  const records=[];
  for(let i=0;i<Math.min(ids.length,48);i+=8){
   const batch=ids.slice(i,i+8).filter(x=>Number.isSafeInteger(x)&&x>0);
   const set=await Promise.allSettled(batch.map(id=>json(fetcher,"https://hacker-news.firebaseio.com/v0/item/"+id+".json")));
   records.push(...set.filter(x=>x.status==="fulfilled").map(x=>candidateFromStory(x.value,at)).filter(Boolean));
  }
  if(ids.length&&!records.length)throw new Error("Kullanılabilir kayıt alınamadı.");
  return records;
 };
 const gh=async()=>{
  const result=await json(fetcher,"https://api.github.com/search/repositories?"+params);
  if(!Array.isArray(result?.items))throw new Error("Liste alınamadı.");
  return result.items.slice(0,60).map(x=>candidateFromRepo(x,at)).filter(Boolean);
 };
 const out=await Promise.allSettled([hn(),gh()]);
 const sources=["Hacker News","GitHub"].map((name,i)=>({name,ok:out[i].status==="fulfilled",count:out[i].value?.length||0}));
 return {sources,candidates:out.flatMap(x=>x.value||[])};
}
export function selectIdeas(candidates,prior=new Set()){
 const known=new Set(prior),groups=new Map(categories.map(x=>[x[0],[]]));
 function titleKey(c) {
  const head=String(c.title).split(/\s+[—–-]\s+|:\s+/)[0];
  return "title:"+canon(head).slice(0,95);
 }
 for(const c of [...candidates].sort((a,b)=>(b.signal-a.signal)||(b.time-a.time)||a.identity.localeCompare(b.identity))){
  const key=titleKey(c);
  if(key.length<10||known.has(key)||known.has(c.identity))continue;
  known.add(key);known.add(c.identity);
  const i=categories.findIndex(x=>x[2].test(c.title+" "+(c.description||"")));
  const [layout,category,,screens,goal]=categories[i];
  groups.get(layout).push({...c,key,layout,category,screens,goal,accent:accent[i]});
 }
 const selected=[];
 while(selected.length<LIMIT){
  let added=0;
  for(const list of groups.values()){if(list.length&&selected.length<LIMIT){selected.push(list.shift());added++;}}
  if(!added)break;
 }
 return selected;
}
export function registerIdeaDiscovery({db,route,need,now=Date.now,collector=collectSignals,timer=true}){
 db.exec(`
 CREATE TABLE IF NOT EXISTS discovery_daily_settings(owner_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, enabled INTEGER NOT NULL DEFAULT 0, next_at INTEGER);
 CREATE TABLE IF NOT EXISTS discovery_daily_runs(owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, day TEXT NOT NULL, phase TEXT NOT NULL, token INTEGER NOT NULL, count INTEGER NOT NULL DEFAULT 0, sources TEXT NOT NULL DEFAULT '[]', PRIMARY KEY(owner_id,day));
 CREATE TABLE IF NOT EXISTS discovery_daily_ideas(owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, identity TEXT NOT NULL, idea_key TEXT NOT NULL, day TEXT NOT NULL, payload TEXT NOT NULL, PRIMARY KEY(owner_id,identity), UNIQUE(owner_id,idea_key));
 CREATE INDEX IF NOT EXISTS discovery_daily_visible ON discovery_daily_ideas(owner_id,day DESC);
 `);
 const q=sql=>db.prepare(sql);
 function owner(user){need(user,401,"Giriş yapın.");return user.id;}
 const setting=id=>q("SELECT enabled,next_at FROM discovery_daily_settings WHERE owner_id=?").get(id);
 const next=at=>Date.parse(nextHubRun(schedule,at));
 async function run(id){
  const start=now(),day=hubDay(start);
  const existing=q("SELECT phase,token FROM discovery_daily_runs WHERE owner_id=? AND day=?").get(id,day);
  if(existing?.phase==="running"&&existing.token>start-LEASE||existing&&existing.phase!=="running")return false;
  const claimed=q(`INSERT INTO discovery_daily_runs(owner_id,day,phase,token) VALUES(?,?,'running',?)
   ON CONFLICT(owner_id,day) DO UPDATE SET token=excluded.token WHERE discovery_daily_runs.phase='running' AND discovery_daily_runs.token<=?`).run(id,day,start,start-LEASE);
  if(!claimed.changes)return false;
  let result;
  try{result=await sharedCollect(start);}catch{result={sources:[],candidates:[]};}
  if(!setting(id)?.enabled){
   q("UPDATE discovery_daily_runs SET phase='paused' WHERE owner_id=? AND day=? AND token=?").run(id,day,start);
   return false;
  }
  const old=q("SELECT identity,idea_key FROM discovery_daily_ideas WHERE owner_id=?").all(id);
  const ideas=selectIdeas(result.candidates,new Set(old.flatMap(row=>[row.identity,row.idea_key])));
  db.exec("BEGIN IMMEDIATE");
  try{
   const count=ideas.reduce((n,i)=>n+Number(q("INSERT OR IGNORE INTO discovery_daily_ideas(owner_id,identity,idea_key,day,payload) VALUES(?,?,?,?,?)").run(id,i.identity,i.key,day,JSON.stringify(i)).changes),0);
   const phase=count===LIMIT?"complete":count?"partial":"empty";
   q("UPDATE discovery_daily_runs SET phase=?,count=?,sources=? WHERE owner_id=? AND day=? AND token=?").run(phase,count,JSON.stringify(result.sources),id,day,start);
   q("UPDATE discovery_daily_settings SET next_at=? WHERE owner_id=? AND enabled=1").run(next(start),id);
   const cutoff=hubDay(start-90*DAY);
   q("DELETE FROM discovery_daily_ideas WHERE owner_id=? AND day<?").run(id,cutoff);
   q("DELETE FROM discovery_daily_runs WHERE owner_id=? AND day<?").run(id,cutoff);
   db.exec("COMMIT");return true;
  }catch(error){db.exec("ROLLBACK");throw error;}
 }
 let batch=null;
 function sharedCollect(at) {
  const day=hubDay(at);
  if(!batch||batch.day!==day||at-batch.at>=15*60_000){
   batch={day,at,request:Promise.resolve().then(()=>collector({at}))};
  }
  return batch.request;
 }
 let active=false;
 async function tick(){
  if(active)return;
  active=true;
  try{
   const ids=q("SELECT owner_id FROM discovery_daily_settings WHERE enabled=1 AND next_at<=? ORDER BY next_at LIMIT 2").all(now());
   for(const {owner_id:id} of ids){
    await run(id);
    const phase=q("SELECT phase FROM discovery_daily_runs WHERE owner_id=? AND day=?").get(id,hubDay(now()))?.phase;
    if(phase&&phase!=="running"&&setting(id)?.enabled)q("UPDATE discovery_daily_settings SET next_at=? WHERE owner_id=? AND next_at<=?").run(next(now()),id,now());
   }
  }finally{active=false;}
 }
 route("GET","/api/discovery/daily-ideas",({user})=>{
  const id=owner(user),cfg=setting(id),last=q("SELECT day,phase,count,sources FROM discovery_daily_runs WHERE owner_id=? ORDER BY day DESC LIMIT 1").get(id);
  const ideas=q("SELECT day,payload FROM discovery_daily_ideas WHERE owner_id=? ORDER BY day DESC,rowid DESC LIMIT 90").all(id).map(row=>({...JSON.parse(row.payload),day:row.day}));
  return {enabled:!!cfg?.enabled,nextAt:cfg?.next_at||null,time:AT,target:LIMIT,last:last?{...last,sources:JSON.parse(last.sources)}:null,ideas};
 });
 route("PUT","/api/discovery/daily-ideas",({user,body})=>{
  const id=owner(user);need(typeof body.enabled==="boolean",400,"Açık veya kapalı seçin.");
  const nextAt=body.enabled?next(now()):null;
  q("INSERT INTO discovery_daily_settings(owner_id,enabled,next_at) VALUES(?,?,?) ON CONFLICT(owner_id) DO UPDATE SET enabled=excluded.enabled,next_at=excluded.next_at").run(id,Number(body.enabled),nextAt);
  return {enabled:body.enabled,nextAt};
 });
 route("POST","/api/discovery/daily-ideas/run",async({user})=>{
  const id=owner(user);need(setting(id)?.enabled,409,"Önce günlük araştırmayı açın.");
  need(await run(id),409,"Bugünün araştırması yapıldı ya da devam ediyor.");return {ok:true};
 });
 const handle=timer?setInterval(()=>tick().catch(()=>{}),60_000):null;
 handle?.unref();
 return {tick,close:()=>{if(handle)clearInterval(handle);}};
}
