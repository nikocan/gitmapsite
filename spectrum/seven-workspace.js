function Grade({g}){return html`<span class=${"grade g"+(g||"N")}>${g?("Güvenlik "+g):"Test edilmedi"}</span>`}

/* ================= v5.2 — GitHub projeleri: skor, gerçek görseller, prototip ================= */
const EMOJI_EXTRA={"🛡️":"shield","📸":"camera","📨":"send","💡":"lightbulb","🔎":"search","🔍":"search","🗂️":"folder","📱":"device","💎":"gem","🔑":"key","⚠️":"alert","⚠":"alert","➕":"plus","✅":"checkCircle","⛔":"circleX","❌":"circleX","🚀":"rocket","★":"star","☆":"star","✨":"sparkles"};
const GRADE_META={A:["Önerilen","#30d158"],B:["İyi","#0a84ff"],C:["Dikkatli","#ff9f0a"],D:["Riskli","#ff453a"]};
function repoScore(r,sec){const why=[];let s=0;
 const st=r.stargazers_count||0,fk=r.forks_count||0,days=(Date.now()-new Date(r.pushed_at||0))/864e5,li=licInfo(r);
 const pop=Math.min(28,Math.log10(st+1)/Math.log10(30000)*28);s+=pop;why.push("popülerlik "+Math.round(pop)+"/28");
 const fr=r.archived?0:days<30?20:days<90?16:days<365?10:days<730?4:0;s+=fr;why.push(r.archived?"arşivlenmiş":"güncellik "+fr+"/20");
 const lc=li.ok?20:li.warn?9:0;s+=lc;why.push("lisans "+lc+"/20");
 const com=Math.min(8,Math.log10(fk+1)/Math.log10(4000)*8);s+=com;
 const iss=st>20?((r.open_issues_count||0)/st<.04?8:(r.open_issues_count||0)/st<.12?4:0):2;s+=iss;why.push("bakım "+Math.round(com+iss)+"/16");
 const doc=(r.description?4:0)+((r.topics||[]).length>=3?3:0)+(r.homepage&&/^https?:/.test(r.homepage)?9:0);s+=doc;why.push("tanıtım/demo "+doc+"/16");
 if(sec&&sec.score!=null){s=s*.7+sec.score*.3;why.push("güvenlik "+sec.score)}
 const score=Math.max(0,Math.min(100,Math.round(s)));const grade=score>=72?"A":score>=56?"B":score>=40?"C":"D";
 return {score,grade,label:GRADE_META[grade][0],col:GRADE_META[grade][1],why}}
function ScoreBadge({s,big}){return html`<span class=${"scb"+(big?" big":"")} title=${"Gitmapp skoru "+s.score+"/100 — "+s.why.join(" · ")} style=${{"--c":s.col}}><svg viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="15.5" class="t"/><circle cx="18" cy="18" r="15.5" class="v" style=${{strokeDasharray:(s.score/100*97.4).toFixed(1)+" 97.4"}}/></svg><b>${big?s.score:s.grade}</b></span>`}
function ScoreLine({s}){return html`<span class="scl" style=${{"--c":s.col}}><i></i>${s.grade} · ${s.label} · ${s.score}</span>`}
function readmeImages(md,o,n,br,max=14){const out=[];if(!md)return out;const re=/!\[[^\]]*\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)|<img[^>]+src=["']([^"']+)["']/gi;let m;const seen=new Set();
 while((m=re.exec(md))){let u=m[1]||m[2];if(!u)continue;
  if(/shields\.io|badge|badgen|travis-ci|codecov|circleci|\/workflows\/|img\.shields|coveralls|gitter|discord|opencollective|buymeacoffee|ko-fi|sponsor|\.svg(\?|$)|star-history|contrib\.rocks|readme-typing|komarev|vercel\.com\/button|deploy\/button|netlify\.com\/img|logo|icon|avatar|emoji|\.gif(\?|$)/i.test(u))continue;
  if(u.startsWith("//"))u="https:"+u;else if(!/^https?:/i.test(u)){u=u.replace(/^\.?\//,"");u=`https://raw.githubusercontent.com/${o}/${n}/${br}/${u}`}
  u=u.replace(/github\.com\/([^/]+)\/([^/]+)\/blob\//,"raw.githubusercontent.com/$1/$2/").replace(/\?raw=true$/,"");
  if(seen.has(u))continue;seen.add(u);out.push(u);if(out.length>=max)break}return out}
const RIMG={
 get:r=>{const entry=LS.get("rimg",{})?.[r.full_name];return entry?.updated===r.pushed_at?entry?.url:undefined},
 set:(r,url)=>{const m=LS.get("rimg",{})||{};delete m[r.full_name];m[r.full_name]={url,updated:r.pushed_at};const keys=Object.keys(m);if(keys.length>400)delete m[keys[0]];LS.set("rimg",m)}
};
async function repoImage(r){const k=r.full_name;const c=RIMG.get(r);if(c!==undefined)return c;const [o,n]=k.split("/");const br=r.default_branch||"main";
 let md=null;for(const f of["README.md","readme.md"]){md=await raw(o,n,br,f);if(md)break}const u=readmeImages(md,o,n,br,1)[0]||"";RIMG.set(r,u);return u}

function ProtoTab({repo,toast,radar=false}){const K="proto:"+repo.full_name;const [html_,setHtml]=useState(()=>{try{return sessionStorage.getItem(K)||""}catch(e){return ""}});const [busy,setBusy]=useState(false);const [live,setLive]=useState("");const [err,setErr]=useState(null);const [dev,setDev]=useState("desktop");const [sum,setSum]=useState("");const [source,setSource]=useState(()=>{try{return sessionStorage.getItem(K+":sha")||""}catch{return ""}});
 async function make(){setBusy(true);setErr(null);setLive("");let acc="";
  try{const j=await apiStream("/api/github/prototype",{url:repo.html_url,provider:"gitmapp"},d=>{acc+=d;setLive(acc)});setHtml(j.html);setSum(j.summary||"");setSource(j.repo?.sha||"");try{sessionStorage.setItem(K,j.html);sessionStorage.setItem(K+":sha",j.repo?.sha||"")}catch(e){}}
  catch(e){setErr(e.message);if(e.status===402)toast("Kredin yetersiz: Hesabım'dan kredi yükleyebilirsin")}setBusy(false)}
 const toStudio=()=>dispatchEvent(new CustomEvent("gm:studio",{detail:{html:html_,title:repo.name+" (prototip)",openDesign:true,...(radar?{radarOrigin:"prototype",source:"github:"+repo.full_name+(source?"@"+source:"")}:{}),emoji:"🐙",color:"#5e5ce6",kind:"app",appId:null,msgs:[{role:"assistant",content:"“"+repo.full_name+"” deposunun yapısından üretilen prototip sağda çalışıyor. Sohbetle değiştirebilir, Tasarım'da düzenleyebilir ya da yayınlayabilirsin."}]}}));
 return html`<div class="proto">
  ${!html_&&!busy?html`<div class="proto-intro"><${AppIcon2} emoji="wand" color="#5e5ce6" size=${56}/><div><b>Yapay zekâ prototipi</b><p>Depo çalıştırılmadan README'si, dosya yapısı ve arayüz dosyaları okunur; menüler, tablolar, formlar ve iş akışları çıkarılıp gerçekçi Türkçe verilerle tıklanabilir bir prototip hazırlanır. PHP, Python, Java gibi sunucu gerektiren projelerde de çalışır.</p>
    <ul><li><${Icon} n="check" s=${14}/> Projenin gerçek modülleri, uydurma yok</li><li><${Icon} n="check" s=${14}/> 4–7 ekran, arama, filtre, form</li><li><${Icon} n="check" s=${14}/> Beğenirsen Geliştir'de devam et</li></ul>
    <button class="btn" onClick=${make}><${Icon} n="wand" s=${15}/> Prototip oluştur</button><small>Geliştirme kadar kredi kullanır (seçili varsayılan model).</small>${err&&html`<div class="bt-warn bad"><${Icon} n="alert" s=${15} c="#ff453a"/><span>${err}</span></div>`}</div></div>`
  :html`<div class="proto-bar"><span>${busy?html`<span class="shimmer">Proje inceleniyor ve prototip yazılıyor… ${(live.length/1024).toFixed(1)} KB</span>`:"Prototip hazır"}</span><span style=${{flex:1}}></span>
    <div class="seg">${[["phone","phone"],["desktop","monitor"]].map(([k,ic])=>html`<button aria-label=${"Önizleme · "+k} key=${k} class=${dev===k?"on":""} onClick=${()=>setDev(k)}><${Icon} n=${ic} s=${14}/></button>`)}</div>
    ${!busy&&html`<button class="btn g s" onClick=${make}><${Icon} n="refresh" s=${14}/> Yeniden</button><button class="btn s" onClick=${toStudio}><${Icon} n="layers" s=${14}/> Tasarımda aç</button>`}</div>
   <div class=${"proto-fr "+dev}>${busy?html`<pre class="lc-b mono">${live.slice(-4000)}<span class="caret"></span></pre>`:html`<iframe title="Prototip" sandbox="allow-scripts allow-forms allow-modals" srcdoc=${withStoreShim(html_)}></iframe>`}</div>
   ${sum&&!busy&&html`<details class="bt-cmd" open><summary>Tespit edilen modüller</summary><div style=${{whiteSpace:"pre-wrap",fontSize:13,color:"var(--label2)"}}>${sum}</div></details>`}`}
 </div>`}
function Card({r,onOpen,saved,onSave,sec}){
 const c=categorize(r);const sc=repoScore(r,sec);const li=licInfo(r);const [ic,col]=LIC_IC[li.cls]||LIC_IC.gN;const owner=(r.owner&&r.owner.login)||r.full_name.split("/")[0];
 return html`<article class="hk hk-a" onClick=${()=>onOpen(r)}>
  <div class="hk-top"><${RepoAvatar} r=${r} size=${52}/><div class="hk-tt"><b title=${r.full_name}>${r.name}</b><span>${owner}</span><span class="hk-cat">${c.name}</span></div>
   <${ScoreBadge} s=${sc}/><button class=${"ib"+(saved?" on":"")} title=${saved?"Listemden çıkar":"Listeme ekle"} onClick=${e=>{e.stopPropagation();onSave(r)}}><${Icon} n=${saved?"bookmarkOn":"bookmark"} s=${16}/></button></div>
  <p class="hk-d">${r.description||"Açıklama yok"}</p>
  <div class="hk-stats"><div><b><${Icon} n="star" s=${12}/> ${fmt(r.stargazers_count)}</b><span>yıldız</span></div><div><b>${r.language?html`<i style=${{background:LANG_COL[r.language]||"#8e8e93"}}></i>${r.language}`:"—"}</b><span>dil</span></div><div><b>${String(ago(r.pushed_at)).replace(/ önce$/,"")}</b><span>güncellendi</span></div><div><b>${sec&&sec.grade?sec.grade:"—"}</b><span>güvenlik</span></div></div>
  <${RepoShot} r=${r}/>
  <div class="hk-lic" title=${li.tip}><${Icon} n=${ic} s=${14} c=${col}/><span>${licLabel(li)}</span><span style=${{marginLeft:"auto"}}><${ScoreLine} s=${sc}/></span></div>
 </article>`;
}

const RADAR_TYPES={app:"Uygulama",template:"Şablon",library:"Kütüphane",assets:"Tasarım kaynağı",guide:"Kaynak listesi",other:"İncelenecek"};
const RADAR_PATHS={demo:"Demo / proje sitesi",web:"Web içe aktarma adayı",ai:"Yapay zekâ prototipi",reference:"Referans olarak kullan"};
function radarType(r){
 const topics=(r.topics||[]).join(" ");
 const text=r.name+" "+(r.description||"")+" "+topics;
 if(/\b(awesome[- ]|curated list|list of|collection of resources)\b/i.test(text))return "guide";
 if(/\b(icon set|icon pack|icon[- ]library|illustration pack|design assets|font family)\b/i.test(text)||/^(icons|design-assets|icon-pack)$/.test(topics))return "assets";
 if(/\b(template|boilerplate|starter kit|starter[- ]template)\b/i.test(text))return "template";
 if(/\b(framework|sdk|library|game engine)\b/i.test(text))return "library";
 return r.language==="Markdown"||!r.language?"other":"app";
}
function radarDemo(r){return /^https?:\/\//i.test(r.homepage||"")||r.has_pages}
function radarPath(r){
 const type=radarType(r);
 if(["library","assets","guide"].includes(type))return "reference";
 if(radarDemo(r))return "demo";
 return STATIC_LANG.includes(r.language)?"web":"ai";
}
function radarScan(r,sec){return sec&&(sec.pushedAt===r.pushed_at||!sec.pushedAt&&Date.parse(sec.date)>=Date.parse(r.pushed_at))?sec:null}
function radarLicense(r){const li=licInfo(r);return li.ok?"İzin verici · "+r.license.spdx_id:li.txt}
function openRadarImport(r){dispatchEvent(new CustomEvent("gm:gh",{detail:{url:r.html_url,review:true}}))}
const RADAR_WORK={
 web:{title:"Web içe aktarımı",hint:"Tarayıcı tabanlı projeler",icon:"layers",color:"#cfff61"},
 demo:{title:"Demo / proje sitesi",hint:"Yayındaki örnekler",icon:"globe",color:"#a7dcff"},
 ai:{title:"Yapay zekâ prototipi",hint:"Etkileşimli akış üret",icon:"wand",color:"#d3bbff"},
 reference:{title:"Tasarım ve kaynaklar",hint:"Bileşenler ve rehberler",icon:"book",color:"#ffd493"},
};
const radarNumber=new Intl.NumberFormat("tr-TR");
const radarCompactNumber=new Intl.NumberFormat("tr-TR",{notation:"compact",maximumFractionDigits:1});
const radarPreferences={};
function RadarCard({entry,onOpen,saved,onSave,compare,onCompare,images}){
 const {repo:r,category,type,path,score,report}=entry,work=RADAR_WORK[path];
 return html`<article class=${"radar-card"+(compare?" radar-picked":"")} style=${{"--route":work.color}}>
   <div class="radar-card-head"><${RepoAvatar} r=${r} size=${40}/>
    <div class="radar-identity"><button type="button" class="radar-title" title=${r.full_name} onClick=${()=>onOpen(r)}>${r.name}</button><small>${r.owner?.login||r.full_name.split("/")[0]}</small></div>
    <button class="radar-icon-button" type="button" aria-label=${r.name+(saved?" listemden çıkar":" listeme ekle")} aria-pressed=${saved} title=${saved?"Listemden çıkar":"Listeme ekle"} onClick=${()=>onSave(r)}><${Icon} n=${saved?"bookmarkOn":"bookmark"} s=${17}/></button>
   </div>
   ${images&&html`<button class="radar-card-media" aria-label=${r.name+" görsellerini aç"} type="button" onClick=${()=>onOpen(r,"ekran")}><${RepoShot} key=${r.pushed_at} r=${r} readmeOnly=${true}/></button>`}
   <div class="radar-card-body">
    <div class="radar-tags"><span>${category.name}</span><span>${RADAR_TYPES[type]}</span></div>
    <p class="radar-description">${r.description||"GitHub açıklaması bulunmuyor."}</p>
    <div class="radar-metrics"><span aria-label=${radarNumber.format(r.stargazers_count||0)+" yıldız"} title=${radarNumber.format(r.stargazers_count||0)+" yıldız"}><${Icon} n="star" s=${14}/> ${radarCompactNumber.format(r.stargazers_count||0)}</span><span>${r.language&&html`<i style=${{background:LANG_COL[r.language]||"#8e8e93"}}></i>`}${r.language||"Dil belirtilmemiş"}</span><span title="Son güncelleme">${r.pushed_at?ago(r.pushed_at):"Tarih yok"}</span></div>
    <div class="radar-evidence">
     <button type="button" title=${score.why.join(" · ")} onClick=${()=>onOpen(r)}><span>Gitmapp</span><b>${score.score}<small>/100</small></b></button>
     <button type="button" onClick=${()=>onOpen(r,"guvenlik")}><span>Güvenlik</span><b>${report?"Ön tarama "+report.grade:"Taranmadı"}</b></button>
     <div title=${licInfo(r).tip}><span>Lisans</span><b>${r.license?.spdx_id&&r.license.spdx_id!=="NOASSERTION"?r.license.spdx_id:"Belirsiz"}</b></div>
    </div>
    <div class="radar-card-actions">
     <button type="button" class="radar-open" title=${RADAR_PATHS[path]} onClick=${()=>onOpen(r,path==="ai"?"prototip":"genel")}><${Icon} n=${work.icon} s=${16}/><span>${work.title}</span><${Icon} n="arrowRight" s=${15}/></button>
     <button type="button" class="radar-icon-button" aria-pressed=${compare} aria-label=${r.name+(compare?" karşılaştırmadan çıkar":" karşılaştırmaya ekle")} title=${compare?"Karşılaştırmadan çıkar":"Karşılaştırmaya ekle"} onClick=${()=>onCompare(r)}><${Icon} n=${compare?"check":"chart"} s=${17}/></button>
    </div>
   </div>
 </article>`;
}

function RadarCompare({repos,secs,close,open}){
 const fields=[
  ["İş kolu",r=>categorize(r).name],["Proje türü",r=>RADAR_TYPES[radarType(r)]],["Stüdyo yolu",r=>RADAR_PATHS[radarPath(r)]],
  ["Gitmapp skoru",r=>repoScore(r).score+"/100"],["Güvenlik ön taraması",r=>{const score=radarScan(r,secs[r.full_name]);return score?score.grade+" · "+score.score+"/100":"Taranmadı"}],
  ["Lisans",radarLicense],["Dil",r=>r.language||"Belirtilmemiş"],["Yıldız",r=>radarNumber.format(r.stargazers_count||0)],
  ["Fork",r=>radarNumber.format(r.forks_count||0)],["Son güncelleme",r=>r.pushed_at?ago(r.pushed_at):"Belirtilmemiş"]
 ];
 return html`<${UiDialog} label="Projeleri karşılaştır" width="920px" close=${close}><div class="radar-compare-dialog">
  <header><h2>Projeleri karşılaştır</h2><button class="radar-icon-button" aria-label="Karşılaştırmayı kapat" onClick=${close}><${Icon} n="x" s=${18}/></button></header>
  <div class="radar-compare-table"><table><thead><tr><th scope="col">Özellik</th>${repos.map(r=>html`<th scope="col" key=${r.full_name}><${RepoAvatar} r=${r} size=${30}/><strong>${r.name}</strong><small>${r.owner?.login||r.full_name.split("/")[0]}</small></th>`)}</tr></thead>
   <tbody>${fields.map(([name,value])=>html`<tr key=${name}><th scope="row">${name}</th>${repos.map(r=>html`<td key=${r.full_name}>${value(r)}</td>`)}</tr>`)}<tr><th scope="row">Proje detayı</th>${repos.map(r=>html`<td key=${r.full_name}><button type="button" class="btn g s" onClick=${()=>{close();open(r)}}>${r.name} projesini aç</button></td>`)}</tr></tbody></table></div>
 </div></${UiDialog}>`;
}

function Discover({results,setResults,open,saved,toggleSave,secs,go}){
 const [query,setQuery]=useState(()=>radarPreferences.query??LS.get("q",""));
 const [search,setSearch]=useState(()=>results.length?radarPreferences.search:null), [loading,setLoading]=useState(false), [error,setError]=useState("");
 const [filters,setFilters]=useState(()=>radarPreferences.filters||{sector:"",kind:"",path:"",scan:"",license:false});
 const [remote,setRemote]=useState(()=>radarPreferences.remote||{lang:"",stars:"",owner:""});
 const [sort,setSort]=useState(()=>radarPreferences.sort||"score");
 const [view,setView]=useState(()=>LS.get("radarView","cards")==="list"?"list":"cards");
 const [mobileFilters,setMobileFilters]=useState(false);
 const [images,setImages]=useState(()=>LS.get("radarImages",true));
 const [compare,setCompare]=useState(()=>radarPreferences.compare||[]),[compareOpen,setCompareOpen]=useState(false),[notice,setNotice]=useState("");
 const {sector,kind,path,scan,license}=filters;
 const {lang,stars,owner}=remote;
 const active=useRef(null),resultsHeading=useRef(null);
 useEffect(()=>()=>{active.current?.abort();active.current=null},[]);
 useEffect(()=>{Object.assign(radarPreferences,{query,search,filters,remote,sort,compare})},[query,search,filters,remote,sort,compare]);
 function updateFilter(key,value){setFilters(f=>({...f,[key]:value}))}
 function updateRemote(key,value){setRemote(f=>({...f,[key]:value}))}
 function resetFilters(){setFilters({sector:"",kind:"",path:"",scan:"",license:false})}
 function changeView(value){setView(value);LS.set("radarView",value)}
 function toggleCompare(repo){
  const selected=compare.some(r=>r.full_name===repo.full_name);
  if(!selected&&compare.length>=3){setNotice("Karşılaştırma için en fazla 3 proje seçilebilir.");return}
  setNotice("");
  setCompare(selected?compare.filter(r=>r.full_name!==repo.full_name):[...compare,repo]);
 }
 async function run({append=false,trend=false,nextQuery=query,nextSector=sector}={}){
  if(append&&!search)return;
  active.current?.abort();
  const controller=new AbortController();active.current=controller;setLoading(true);setError("");
  const topic=SECTORS.find(s=>s.id===nextSector)?.kw[0]||"";
  const request=append?search:{q:nextQuery.trim(),topic,sector:nextSector,lang,stars,owner:owner.trim(),trend};
  const page=append?search.page+1:1;
  const slug=/^(?:https?:\/\/(?:www\.)?github\.com\/)?([\w.-]+\/[\w.-]+?)(?:\.git)?\/?$/i.exec(request.q)?.[1];
  const parts=[(slug?"repo:"+slug:request.q)||(!request.trend&&request.topic?"topic:"+request.topic:""),"is:public","archived:false"];
  if(request.lang)parts.push('language:"'+request.lang+'"');
  if(request.stars||request.trend)parts.push("stars:>="+(request.stars||20));
  if(request.owner)parts.push(/^(org|user):/.test(request.owner)?request.owner:"user:"+request.owner);
  if(request.trend)parts.push("created:>="+new Date(Date.now()-30*864e5).toISOString().slice(0,10));
  if(parts.length===2)parts.push("stars:>=100");
  try{
   const j=await gh("/search/repositories?"+new URLSearchParams({q:parts.filter(Boolean).join(" "),sort:"stars",order:"desc",per_page:"30",page:String(page)}),controller.signal);
   if(controller.signal.aborted)return;
   setSearch({...request,page,total:j.total_count,more:j.items.length===30&&page*30<Math.min(j.total_count,1000)});
   setResults(append?[...new Map([...results,...j.items].map(r=>[r.id,r])).values()]:j.items);
   LS.set("q",nextQuery);
   if(!append&&request.q)track("radar_search",{query:request.q});
  }catch(e){if(!controller.signal.aborted)setError(e.message==="Failed to fetch"?"GitHub aramasına bağlanılamadı. Yeniden deneyebilirsin.":e.message)}
  finally{if(active.current===controller){active.current=null;setLoading(false)}}
 }
 useEffect(()=>{if(!results.length)run()},[]);
 function browse(nextSector){
  resetFilters();updateFilter("sector",nextSector);setQuery("");run({nextQuery:"",nextSector});
 }
 function choosePath(value){
  updateFilter("path",path===value?"":value);
  if(window.matchMedia("(max-width: 740px)").matches)resultsHeading.current?.scrollIntoView({block:"start"});
 }
 const entries=useMemo(()=>results.map(repo=>({repo,category:categorize(repo),type:radarType(repo),path:radarPath(repo),score:repoScore(repo),report:radarScan(repo,secs[repo.full_name])})),[results,secs]);
 const shown=entries.filter(row=>(
  (!sector||row.category.id===sector||search?.sector===sector&&!!search.topic&&!search.q&&!search.trend)
   &&(!kind||row.type===kind)&&(!path||row.path===path)&&(!license||licInfo(row.repo).ok)&&(!scan||(scan==="done"?!!row.report:!row.report))
 )).sort((a,b)=>sort==="recent"?new Date(b.repo.pushed_at||0)-new Date(a.repo.pushed_at||0):sort==="stars"?b.repo.stargazers_count-a.repo.stargazers_count:b.score.score-a.score.score);
 const pathCounts=entries.reduce((counts,row)=>{counts[row.path]=(counts[row.path]||0)+1;return counts},{});
 const hasFilters=Object.values(filters).some(Boolean);
 return html`<section class="radar-discover radar-catalog">
  <header class="radar-mast">
   <div class="radar-hero-art" aria-hidden="true"><i></i><i></i><i></i></div>
   <div class="radar-mast-content"><div class="radar-mast-label"><${Icon} n="github" s=${17}/> GitHub Radar</div>
    <h1>Açık kaynak projeleri keşfet</h1>
    <p>Kullanım alanına göre ara, projeleri karşılaştır ve uygun olanı Stüdyo’da aç.</p>
    <form class="radar-search" onSubmit=${e=>{e.preventDefault();run()}}>
     <div class="radar-search-field"><${Icon} n="search" s=${18}/><input class="in" type="search" aria-label="GitHub projelerinde ara" placeholder="Proje, konu veya GitHub deposu" value=${query} onInput=${e=>setQuery(e.target.value)}/></div>
     <button class="btn" type="submit" disabled=${loading}>${loading?"Aranıyor…":"Ara"}</button>
    </form>
   </div>
   <button class="radar-agent-link" type="button" onClick=${()=>go("uretim-ajani")}><${Icon} n="bot" s=${16}/> Üretim ajanı <${Icon} n="arrowRight" s=${14}/></button>
  </header>
  <div class="radar-path-grid" aria-label="Stüdyo yolları">
   ${Object.entries(RADAR_WORK).map(([key,work])=>html`<button key=${key} type="button" aria-pressed=${path===key} class="radar-path-button" style=${{"--route":work.color}} onClick=${()=>choosePath(key)}>
    <span class="radar-path-icon"><${Icon} n=${work.icon} s=${20}/></span><span><b>${work.title}</b><small>${work.hint}</small></span><span class="radar-path-count" aria-label=${(pathCounts[key]||0)+" yüklü proje"}>${pathCounts[key]||0}</span>
   </button>`)}
  </div>
  <section class="radar-content" aria-labelledby="radar-results-title">
   <div class="radar-content-top" ref=${resultsHeading}>
    <div><h2 id="radar-results-title">Projeler</h2><span role="status">${loading&&!results.length?"GitHub’dan yükleniyor…":radarNumber.format(shown.length)+" gösteriliyor"+(search?" · "+radarNumber.format(search.total)+" GitHub sonucu":"")}</span></div>
    <div class="radar-toolbar">
     <label class="radar-sort"><select class="in" aria-label="Sırala" value=${sort} onChange=${e=>setSort(e.target.value)}><option value="score">Gitmapp skoru</option><option value="stars">GitHub yıldızı</option><option value="recent">Son güncelleme</option></select></label>
     <button type="button" class="radar-mobile-filter" aria-controls="radar-catalog-filters" aria-expanded=${mobileFilters} onClick=${()=>setMobileFilters(v=>!v)}>Filtreler${hasFilters?" · "+Object.values(filters).filter(Boolean).length:""}</button>
     <div class="radar-view" aria-label="Görünüm">
      <button type="button" title="Kart görünümü" aria-label="Kart görünümü" aria-pressed=${view==="cards"} onClick=${()=>changeView("cards")}><${Icon} n="grid" s=${17}/></button>
      <button type="button" title="Liste görünümü" aria-label="Liste görünümü" aria-pressed=${view==="list"} onClick=${()=>changeView("list")}><${Icon} n="layers" s=${17}/></button>
     </div>
    </div>
   </div>
   <div class="radar-shortcuts" aria-label="Kullanım alanları">
    ${[["","Tümü"],["crm","CRM"],["eticaret","E-ticaret"],["egitim","Eğitim"],["oyun","Oyun"],["dev","Geliştirici araçları"]].map(([id,label])=>html`<button key=${id} type="button" aria-pressed=${sector===id&&!search?.trend} disabled=${loading} onClick=${()=>browse(id)}>${label}</button>`)}
    <button type="button" class="radar-trend" aria-pressed=${!!search?.trend} disabled=${loading} onClick=${()=>{updateFilter("sector","");run({trend:true,nextSector:""})}}><${Icon} n="flame" s=${15}/> Son 30 gün</button>
   </div>
   <div class="radar-filter-panel" id="radar-catalog-filters" data-expanded=${mobileFilters?"true":"false"}>
    <div class="radar-filters">
     <label>İş kolu<select class="in" aria-label="İş kolu" value=${sector} onChange=${e=>updateFilter("sector",e.target.value)}><option value="">Tümü</option>${SECTORS.map(s=>html`<option key=${s.id} value=${s.id}>${s.name}</option>`)}</select></label>
     <label>Proje türü<select class="in" aria-label="Proje türü" value=${kind} onChange=${e=>updateFilter("kind",e.target.value)}><option value="">Tümü</option>${Object.entries(RADAR_TYPES).map(([k,v])=>html`<option key=${k} value=${k}>${v}</option>`)}</select></label>
     <label>Stüdyo yolu<select class="in" aria-label="Stüdyo yolu" value=${path} onChange=${e=>updateFilter("path",e.target.value)}><option value="">Tümü</option>${Object.entries(RADAR_PATHS).map(([k,v])=>html`<option key=${k} value=${k}>${v}</option>`)}</select></label>
     <label>Güvenlik<select class="in" aria-label="Güvenlik" value=${scan} onChange=${e=>updateFilter("scan",e.target.value)}><option value="">Tümü</option><option value="done">Ön tarama var</option><option value="pending">Taranmadı</option></select></label>
    </div>
    <details class="radar-advanced"><summary>Diğer filtreler</summary>
     <form onSubmit=${e=>{e.preventDefault();run()}}>
      <div class="radar-filters">
       <label>Dil<select class="in" aria-label="Dil" value=${lang} onChange=${e=>updateRemote("lang",e.target.value)}><option value="">Tüm diller</option>${["TypeScript","JavaScript","HTML","Python","PHP","Go","Java","C#","Ruby","Rust","Dart","Kotlin","Swift","Vue"].map(l=>html`<option key=${l}>${l}</option>`)}</select></label>
       <label>En az yıldız<select class="in" aria-label="En az yıldız" value=${stars} onChange=${e=>updateRemote("stars",e.target.value)}><option value="">Tümü</option>${[10,100,1000,10000].map(n=>html`<option key=${n} value=${n}>${radarNumber.format(n)}</option>`)}</select></label>
       <label>GitHub hesabı<input class="in" aria-label="GitHub hesabı" placeholder="Kullanıcı veya org:kuruluş" value=${owner} onInput=${e=>updateRemote("owner",e.target.value)}/></label>
      </div>
      <div class="radar-filter-tail"><label><input type="checkbox" checked=${license} onChange=${e=>updateFilter("license",e.target.checked)}/> İzin verici lisans</label><label><input type="checkbox" checked=${images} onChange=${e=>{setImages(e.target.checked);LS.set("radarImages",e.target.checked)}}/> README görselleri</label><button class="btn g s" disabled=${loading}>GitHub aramasını güncelle</button></div>
     </form>
    </details>
    ${hasFilters&&html`<button type="button" class="radar-clear" onClick=${resetFilters}>Sonuç filtrelerini temizle</button>`}
   </div>
   ${error&&html`<p class="radar-alert" role="alert">${error} <button type="button" class="btn g s" onClick=${()=>run()}>Yeniden ara</button></p>`}
   ${shown.length?html`<div class=${"radar-grid radar-grid-"+view} aria-busy=${loading}>${shown.map(entry=>{const r=entry.repo;return html`<${RadarCard} key=${r.full_name} entry=${entry} onOpen=${open} saved=${!!saved[r.full_name]} onSave=${toggleSave} images=${images&&view==="cards"} compare=${compare.some(x=>x.full_name===r.full_name)} onCompare=${toggleCompare}/>`})}</div>`:
    html`<div class="radar-empty"><${Icon} n="search" s=${24}/><b>${loading?"GitHub projeleri aranıyor…":error?"Arama tamamlanamadı":search?"Bu filtrelerle eşleşen proje yok":"GitHub’da projelere göz at"}</b>
     ${!loading&&hasFilters&&html`<button type="button" class="btn g s" onClick=${resetFilters}>Filtreleri temizle</button>`}</div>`}
   ${search?.more&&html`<div class="radar-more"><button type="button" class="btn g" disabled=${loading} onClick=${()=>run({append:true})}>${loading?"Yükleniyor…":"Daha fazla yükle"}</button></div>`}
  </section>
  ${compare.length>0&&html`<aside class="radar-compare-bar" aria-label="Karşılaştırma listesi">
   <div><b>Karşılaştırma</b><small>${compare.length}/3 proje</small></div>
   <div class="radar-tray-items">${compare.map(r=>html`<button key=${r.full_name} type="button" class="radar-tray-item" aria-label=${r.name+" seçimden kaldır"} onClick=${()=>toggleCompare(r)}><span>${r.name}</span><${Icon} n="x" s=${13}/></button>`)}</div>
   <span role="status" class="radar-tray-notice">${notice|| (compare.length===1?"Bir proje daha seç":"")}</span>
   <button type="button" class="btn s" disabled=${compare.length<2} onClick=${()=>setCompareOpen(true)}>Karşılaştır</button>
  </aside>`}
  ${compareOpen&&html`<${RadarCompare} repos=${compare} secs=${secs} close=${()=>setCompareOpen(false)} open=${open}/>`}
 </section>`;
}

function Categories({results,saved,open}){
 const pool=[...results];Object.values(saved).forEach(s=>{if(!pool.find(r=>r.full_name===s.full_name))pool.push(s)});
 const groups={};pool.forEach(r=>{const c=categorize(r);(groups[c.id]=groups[c.id]||{...c,items:[]}).items.push(r)});
 const arr=Object.values(groups).sort((a,b)=>b.items.length-a.items.length);const max=Math.max(1,...arr.map(a=>a.items.length));
 return html`<div><h1>İş Kolları</h1><p class="sub">Yüklenen ve listenizdeki projelerin sektörel dağılımı.</p>
  ${!arr.length?html`<div class="empty">Önce Keşfet'ten arama yapın.</div>`:html`
  <div class="box">${arr.map(g=>html`<div style=${{display:"flex",alignItems:"center",gap:10,margin:"6px 0"}}><span style=${{width:190}}>${symbolIcon(g.ic)} ${g.name}</span><div style=${{flex:1,background:"#131312",borderRadius:6,height:14}}><div style=${{width:(g.items.length/max*100)+"%",height:"100%",borderRadius:6,background:"linear-gradient(90deg,#e4ff3d,#a3e635)"}}></div></div><b style=${{width:30,textAlign:"right"}}>${g.items.length}</b></div>`)}</div>
  ${arr.map(g=>html`<h2>${symbolIcon(g.ic)} ${g.name} <span style=${{color:"var(--mut)",fontWeight:400}}>· ${g.items.length}</span></h2>
   <table><tbody>${g.items.slice(0,10).map(r=>html`<tr style=${{cursor:"pointer"}} onClick=${()=>open(r)}><td><b>${r.full_name}</b><div style=${{color:"var(--mut)",fontSize:12}}>${(r.description||"").slice(0,110)}</div></td><td>${r.language||"—"}</td><td><${Icon} n="star" s=${16}/> ${fmt(r.stargazers_count)}</td></tr>`)}</tbody></table>`)}`}
 </div>`;
}

function SecurityTab({repo,sec,runSec,busy}){
 if(!sec)return html`<div class="empty"><p>Bu proje henüz güvenlik testinden geçmedi.</p><button class="btn" disabled=${busy} onClick=${runSec}>${busy?"Test ediliyor…":iconLabel("🛡️ Güvenlik testini başlat")}</button></div>`;
 const ic={ok:"✓",warn:"!",bad:"✕",info:"i"};
 return html`<div>
  <div style=${{display:"flex",gap:16,alignItems:"center",marginBottom:12}}><div class=${"grade g"+sec.grade} style=${{fontSize:34,padding:"10px 20px"}}>${sec.grade}</div><div><b style=${{fontSize:20}}>${sec.score}/100</b><div style=${{color:"var(--mut)"}}>Test: ${new Date(sec.date).toLocaleString("tr-TR")}</div></div><button class="btn g s" style=${{marginLeft:"auto"}} disabled=${busy} onClick=${runSec}>Yeniden test et</button></div>
  ${sec.checks.map(c=>html`<div class="row"><span class=${"dot d-"+c.lvl}>${ic[c.lvl]}</span><div><b>${c.title}</b><div style=${{color:"var(--mut)"}}>${c.detail}</div></div></div>`)}
  ${sec.vulns.length>0&&html`<h2>Zafiyetli bağımlılıklar</h2><table><thead><tr><th>Paket</th><th>Sürüm</th><th>Kayıtlar</th></tr></thead><tbody>${sec.vulns.map(v=>html`<tr><td>${v.pkg} <span class="tag">${v.eco}</span></td><td>${v.ver}</td><td>${v.ids.slice(0,4).map(id=>html`<a href=${"https://osv.dev/vulnerability/"+id} target="_blank" style=${{marginRight:6}}>${id}</a>`)}${v.ids.length>4?" +"+(v.ids.length-4):""}</td></tr>`)}</tbody></table>`}
  ${sec.scorecard&&sec.scorecard.checks&&html`<h2>OpenSSF Scorecard detayları</h2><table><tbody>${sec.scorecard.checks.map(c=>html`<tr><td>${c.name}</td><td style=${{width:60}}><b>${c.score<0?"—":c.score}</b>/10</td><td style=${{color:"var(--mut)",fontSize:12}}>${c.reason}</td></tr>`)}</tbody></table>`}
  <p style=${{color:"var(--mut)",fontSize:12,marginTop:14}}>Not: Bu otomatik ön taramadır (statik kontroller + açık zafiyet veritabanları). Canlıya almadan önce kod incelemesi ve bağımlılık güncellemesi önerilir.</p>
 </div>`;
}

function Screens({shots,load,busy}){
 if(!shots)return html`<div class="empty"><button class="btn" disabled=${busy} onClick=${load}>${busy?"Toplanıyor…":iconLabel("📸 Arayüz ekranlarını topla")}</button></div>`;
 return html`<div class="gal">${shots.map(s=>html`<figure><a href=${s.src} target="_blank"><img loading="lazy" src=${s.src} onError=${e=>{e.target.closest("figure").style.display="none"}}/></a><figcaption>${s.cap}</figcaption></figure>`)}</div>`;
}

function BuildTab({repo,sec,builds,addBuild,toast,importRepo}){
 const [notes,setNotes]=useState("");const url=repo.html_url;
 const prof=deployProfile(repo,sec&&sec.pkg);
 const cmd=`Gitmapsite görevi — "${repo.full_name}" projesini yap:
1) ${url} deposunu klonla, ${prof.fw} yapısını incele.
2) Güvenlik bulgularını düzelt${sec?` (mevcut not: ${sec.grade}, ${sec.score}/100${sec.vulns.length?`, ${sec.vulns.length} zafiyetli paket`:""})`:""}; bağımlılıkları güncelle.
3) Türkçeleştir, koyu tema kurumsal arayüz uygula.${notes?`\n4) Ek geliştirmeler: ${notes}`:""}
${notes?"5":"4"}) Hedef: ${prof.target}. Derle (${prof.cmd||"derleme yok"}), canlıya al, canlı URL'yi bana ver.`;
 const q=builds.find(b=>b.full===repo.full_name);
 async function copy(){try{await navigator.clipboard.writeText(cmd);toast("Komut kopyalandı — kod asistanına yapıştırın")}catch(e){toast("Kopyalanamadı, metni seçip kopyalayın")}}
 return html`<div>
  <div class="bt-sum"><div><span>Yapı</span><b>${prof.fw}</b></div><div><span>Derleme</span><b>${prof.cmd||"gerekmiyor"}</b></div><div><span>Çıktı</span><b>${prof.dir||"—"}</b></div><div><span>Önerilen sunucu</span><b>${prof.target}</b></div></div>
   ${!sec&&html`<div class="bt-warn"><${Icon} n="alert" s=${15} c="#ff9f0a"/><span>Canlıya almadan önce <b>Güvenlik</b> sekmesinden testi çalıştırın.</span></div>`}
   ${sec&&sec.grade==="D"&&html`<div class="bt-warn bad"><${Icon} n="alert" s=${15} c="#ff453a"/><span>Güvenlik notu D: düzeltmeden canlıya almayın.</span></div>`}
  <div class="bt-sec">Gitmapp ile</div>
  <div class="bt-opts">
   <button class="bt-o" onClick=${importRepo}><${Icon} n="eye" s=${18}/><span><b>Önizleme ve tasarım</b><small>Depo incelemesi, içe aktarma ve Stüdyo’da düzenleme</small></span><${Icon} n="chevRight" s=${15} c="#8e8e93"/></button>
   <button class="bt-o" onClick=${()=>dispatchEvent(new CustomEvent("gm:proto",{detail:{full:repo.full_name}}))}><${Icon} n="wand" s=${18}/><span><b>Yapay zekâ prototipi</b><small>PHP, Python dahil her projeyi anlayıp tıklanabilir prototip çıkarır</small></span><${Icon} n="chevRight" s=${15} c="#8e8e93"/></button>
  </div>
  <div class="bt-sec">Kaynak kodla</div>
  <ol class="bt-steps">
   <li><div><b>Kendi hesabına kopyala (fork)</b><a class="btn g s" href=${url+"/fork"} target="_blank" rel="noopener"><${Icon} n="branch" s=${14}/> GitHub'da fork et</a></div></li>
   <li><div><b>Geliştirme talebini yaz</b><textarea aria-label="Projenin gereksinimleri" class="in" style=${{width:"100%",minHeight:64}} placeholder="ör. Türkçe arayüz, logo değişimi, Supabase veritabanı, ödeme modülü…" value=${notes} onInput=${e=>setNotes(e.target.value)}></textarea>
    <details class="bt-cmd"><summary>Geliştirme komutunu göster</summary><pre class="cmd">${cmd}</pre></details>
    <button class="btn s" onClick=${copy}><${Icon} n="copy" s=${14}/> Geliştirme komutunu kopyala</button><small class="bt-n">Komut proje geliştirme adımlarını tarif eder; yayın öncesi testler ve onayın gerekir.</small></div></li>
   <li><div><b>Olduğu gibi canlıya al</b><span class="bt-row"><a class="btn g s" target="_blank" rel="noopener" href=${"https://app.netlify.com/start/deploy?repository="+url}>Netlify</a><a class="btn g s" target="_blank" rel="noopener" href=${"https://vercel.com/new/clone?repository-url="+encodeURIComponent(url)}>Vercel</a><a class="btn g s" target="_blank" rel="noopener" href=${"https://render.com/deploy?repo="+url}>Render</a></span></div></li>
   <li><div><b>Yapım kuyruğunda takip et</b>${q?html`<span class="tag">Kuyrukta: ${q.status}</span>`:html`<button class="btn g s" onClick=${()=>{addBuild(repo,notes,prof);toast("Yapım kuyruğuna eklendi")}}><${Icon} n="plus" s=${14}/> Kuyruğa ekle</button>`}</div></li>
  </ol>
 </div>`;
}

function RadarOverview({repo,sc,sec,langs,setTab,importRepo}){
 const path=radarPath(repo),work=RADAR_WORK[path];
 const language=Object.entries(langs||{}).sort((a,b)=>b[1]-a[1]).slice(0,5);
 const total=Object.values(langs||{}).reduce((a,b)=>a+b,0);
 const summaries={
  web:"Depodan tarayıcıda açılabilen sayfaları ve düzenleme seçeneklerini kontrol et.",
  demo:"Proje sitesini incele veya depodaki içe aktarılabilir sayfaları bul.",
  ai:"Depo belgelerinden ve arayüz dosyalarından tıklanabilir bir taslak oluştur.",
  reference:"Projeyi kütüphane, tasarım kaynağı veya rehber olarak incele."
 };
 return html`<div class="radar-detail-layout">
  <div class="radar-detail-main">
   <button type="button" class="radar-card-media" aria-label="Proje görsellerini aç" onClick=${()=>setTab("ekran")}><${RepoShot} r=${repo} readmeOnly=${true}/></button>
   <section class="radar-detail-section"><h3>Proje hakkında</h3><p>${repo.description||"GitHub açıklaması bulunmuyor."}</p>
    <div class="radar-tags">${(repo.topics||[]).slice(0,10).map(t=>html`<span key=${t}>${t}</span>`)}</div>
   </section>
   ${total>0&&html`<section class="radar-detail-section"><h3>Teknolojiler</h3><div class="radar-languages" aria-hidden="true">${language.map(([name,bytes])=>html`<i key=${name} style=${{width:(bytes/total*100)+"%",background:LANG_COL[name]||"#8e8e93"}}></i>`)}</div>
    <ul class="radar-language-list">${language.map(([name,bytes])=>html`<li key=${name}><i style=${{background:LANG_COL[name]||"#8e8e93"}}></i>${name} <span>%${(bytes/total*100).toLocaleString("tr-TR",{maximumFractionDigits:1})}</span></li>`)}</ul>
   </section>`}
   <section class="radar-detail-section"><h3>GitHub istatistikleri</h3><dl class="radar-detail-numbers">
    ${[["Yıldız",radarNumber.format(repo.stargazers_count||0)],["Fork",radarNumber.format(repo.forks_count||0)],["Açık konu",radarNumber.format(repo.open_issues_count||0)],["Son güncelleme",repo.pushed_at?ago(repo.pushed_at):"Belirtilmemiş"]].map(([k,v])=>html`<div key=${k}><dt>${k}</dt><dd>${v}</dd></div>`)}
   </dl></section>
  </div>
  <aside class="radar-detail-side">
   <section class="radar-handoff" style=${{"--route":work.color}}>
    <span class="radar-path-icon"><${Icon} n=${work.icon} s=${22}/></span><h3>${work.title}</h3><p>${summaries[path]}</p>
    ${path==="reference"?html`<a class="btn s" href=${repo.html_url} target="_blank" rel="noopener noreferrer">Kaynağı aç <${Icon} n="arrowRight" s=${15}/></a>`:path==="ai"?html`<button type="button" class="btn s" onClick=${()=>setTab("prototip")}><${Icon} n="wand" s=${15}/> Prototipi incele</button>`:html`<button type="button" class="btn s" onClick=${importRepo}><${Icon} n="layers" s=${15}/> Çalıştırma yolunu incele</button>`}
    ${path==="ai"&&html`<button type="button" class="btn g s" onClick=${importRepo}>Depo yapısını incele</button>`}
    ${path==="demo"&&/^https?:\/\//.test(repo.homepage||"")&&html`<a class="btn g s" href=${repo.homepage} target="_blank" rel="noopener noreferrer">Proje sitesi <${Icon} n="external" s=${13}/></a>`}
   </section>
   <section class="radar-detail-section">
    <h3>Kalite ve uygunluk</h3>
    <dl class="radar-readiness"><div><dt>Gitmapp skoru</dt><dd>${sc.score}/100</dd></div><div><dt>Güvenlik ön taraması</dt><dd>${sec?sec.grade+" · "+sec.score+"/100":"Taranmadı"}</dd></div><div><dt>Lisans</dt><dd>${radarLicense(repo)}</dd></div></dl>
    <details><summary>Gitmapp puanının dökümü</summary><ul>${sc.why.map(reason=>html`<li key=${reason}>${reason}</li>`)}</ul></details>
    <button type="button" class="btn g s" onClick=${()=>setTab("guvenlik")}><${Icon} n="shield" s=${15}/> Güvenlik ayrıntıları</button>
   </section>
  </aside>
 </div>`;
}

function Detail({repo,initialTab,close,sec,setSec,saved,toggleSave,builds,addBuild,toast,present,onWant}){
 const [tab,setTab]=useState(initialTab||"genel");const [busy,setBusy]=useState(false);const [shots,setShots]=useState(null);const [langs,setLangs]=useState(null);const [shotBusy,setShotBusy]=useState(false);
 const c=categorize(repo);const sc=repoScore(repo,onWant?sec:undefined);
 useEffect(()=>{const h=e=>{if(e.detail&&e.detail.full===repo.full_name)setTab("prototip")};addEventListener("gm:proto",h);return()=>removeEventListener("gm:proto",h)},[repo.full_name]);
 useEffect(()=>{if(!onWant)return;const k=e=>{if(e.key==="Escape")close()};addEventListener("keydown",k);return()=>removeEventListener("keydown",k)},[]);
 useEffect(()=>{gh(`/repos/${repo.full_name}/languages`).then(setLangs).catch(()=>{})},[repo.full_name]);
 async function runSec(){setBusy(true);try{setSec(repo.full_name,await securityScan(repo))}catch(e){toast(e.message)}setBusy(false)}
 async function loadShots(){setShotBusy(true);try{setShots(await getScreens(repo))}catch(e){toast(e.message)}setShotBusy(false)}
 useEffect(()=>{if(tab==="ekran"&&!shots)loadShots()},[tab]);
 const lt=langs?Object.values(langs).reduce((a,b)=>a+b,0):0;const COL=["#e4ff3d","#a3e635","#22c55e","#f59e0b","#ef4444","#06b6d4","#ec4899"];
 const importRepo=()=>{close();openRadarImport(repo)};
 const header=onWant?html`<div class="dh-top"><${RepoAvatar} r=${repo} size=${54}/><div class="dh-t"><h2 title=${repo.full_name}>${repo.name}</h2><span>${repo.owner?.login||repo.full_name.split("/")[0]} · ${c.name}</span><div class="dh-b"><${ScoreLine} s=${sc}/><span class="dh-li" title=${licInfo(repo).tip}>${licLabel(licInfo(repo))}</span><${Grade} g=${sec&&sec.grade}/><span><${Icon} n="star" s=${13}/> ${fmt(repo.stargazers_count)}</span></div></div>
    <div class="dh-a"><button class="btn s" disabled=${!licInfo(repo).ok&&!licInfo(repo).warn} onClick=${()=>onWant(repo)}>İste</button><button class="btn g s" onClick=${()=>present([repo])}>Sunum</button><button class="ib" aria-label="Detayı kapat" onClick=${close}><${Icon} n="x" s=${16}/></button></div></div>`:
  html`<div class="radar-detail-header"><${RepoAvatar} r=${repo} size=${52}/><div class="radar-detail-identity"><span>${repo.owner?.login||repo.full_name.split("/")[0]}</span><h2>${repo.name}</h2><div class="radar-tags"><span>${c.name}</span><span>${RADAR_TYPES[radarType(repo)]}</span></div></div>
   <div class="radar-detail-buttons"><a class="radar-icon-button" aria-label="GitHub kaynağını aç" title="GitHub kaynağını aç" href=${repo.html_url} target="_blank" rel="noopener noreferrer"><${Icon} n="github" s=${18}/></a>
    <button class="radar-icon-button" aria-label=${saved?"Listemden çıkar":"Listeme ekle"} aria-pressed=${saved} onClick=${()=>toggleSave(repo)}><${Icon} n=${saved?"bookmarkOn":"bookmark"} s=${18}/></button>
    <button class="radar-icon-button" aria-label="Sunumu aç" title="Sunumu aç" onClick=${()=>{close();present([repo])}}><${Icon} n="play" s=${17}/></button>
    <button class="radar-icon-button" aria-label="Detayı kapat" onClick=${close}><${Icon} n="x" s=${18}/></button>
   </div></div>`;
 const content=html`<div class=${onWant?"dw":"radar-detail"} onClick=${onWant?(e=>e.stopPropagation()):undefined}>
  <div class=${onWant?"dh dh2":"radar-detail-top"}>${header}
   <nav class=${onWant?"seg dtabs":"radar-detail-nav"} aria-label="Proje ayrıntıları">${[["genel","Genel bakış","eye"],["ekran","Görseller","image"],["guvenlik","Güvenlik","shield"],["prototip","Prototip","wand"],...(onWant?[]:[["yap","Yayın planı","rocket"]])].map(([k,l,ic])=>html`<button key=${k} class=${tab===k?"on":""} aria-pressed=${tab===k} onClick=${()=>setTab(k)}><${Icon} n=${ic} s=${15}/>${l}</button>`)}</nav></div>
  <div class="db">
   ${tab==="genel"&&!onWant&&html`<${RadarOverview} repo=${repo} sc=${sc} sec=${sec} langs=${langs} setTab=${setTab} importRepo=${importRepo}/>`}
   ${tab==="genel"&&onWant&&html`<div>
    <${RepoShot} r=${repo} onClick=${()=>setTab("ekran")} readmeOnly=${!onWant}/>
    <div class="scorebox" style=${{"--c":sc.col}}><${ScoreBadge} s=${sc} big=${true}/><div><b>Gitmapp skoru · ${sc.score}/100</b><span>${sc.why.join(" · ")}</span></div></div>
    <p style=${{fontSize:15,lineHeight:1.6}}>${repo.description||"Açıklama yok."}</p>
    <div class="chips">${(repo.topics||[]).map(t=>html`<span class="tag">#${t}</span>`)}</div>
    <div class="stat"><div class="st"><b>${fmt(repo.stargazers_count)}</b><span>Yıldız</span></div><div class="st"><b>${fmt(repo.forks_count)}</b><span>Fork</span></div><div class="st"><b>${fmt(repo.open_issues_count)}</b><span>Açık konu</span></div><div class="st"><b>${!repo.license?"—":repo.license.spdx_id==="NOASSERTION"?"Özel":repo.license.spdx_id}</b><span>Lisans</span></div><div class="st"><b style=${{fontSize:15}}>${ago(repo.pushed_at)}</b><span>Son güncelleme</span></div></div>
    ${langs&&lt>0&&html`<div class="box"><b>Teknolojiler</b><div class="lang">${Object.entries(langs).slice(0,7).map(([k,v],i)=>html`<div style=${{width:(v/lt*100)+"%",background:COL[i]}}></div>`)}</div><div class="meta">${Object.entries(langs).slice(0,7).map(([k,v],i)=>html`<span><span style=${{color:COL[i]}}>●</span> ${k} ${(v/lt*100).toFixed(1)}%</span>`)}</div></div>`}
    <div style=${{display:"flex",gap:8,flexWrap:"wrap"}}><a class="btn g s" href=${repo.html_url} target="_blank" rel="noopener"><${Icon} n="github" s=${14}/> GitHub'da aç</a>${repo.homepage&&/^https?:/.test(repo.homepage)&&html`<a class="btn g s" href=${repo.homepage} target="_blank" rel="noopener"><${Icon} n="play" s=${13}/> Canlı demo</a>`}<button class="btn g s" onClick=${()=>{if(onWant){dispatchEvent(new CustomEvent("gm:gh",{detail:{url:repo.html_url}}));return}close();openRadarImport(repo)}}><${Icon} n="eye" s=${14}/> Gitmapp'te önizle</button></div>
   </div>`}
   ${tab==="guvenlik"&&html`<${SecurityTab} repo=${repo} sec=${sec} runSec=${runSec} busy=${busy}/>`}
   ${tab==="ekran"&&html`<${Screens} shots=${shots} load=${loadShots} busy=${shotBusy}/>`}
   ${tab==="prototip"&&html`<${ProtoTab} repo=${repo} toast=${toast} radar=${!onWant}/>`}
   ${tab==="yap"&&html`<${BuildTab} repo=${repo} sec=${sec} builds=${builds} addBuild=${addBuild} toast=${toast} importRepo=${importRepo}/>`}
  </div></div>`;
 return onWant?html`<div class="drawer" onClick=${close}>${content}</div>`:html`<${UiDialog} label=${repo.name+" proje detayı"} width="860px" className="radar-detail-dialog" close=${close}>${content}</${UiDialog}>`;
}

/* ================= SUNUM ================= */
function useDeckData(repos,secs){
 const [data,setData]=useState({});
 useEffect(()=>{let alive=true;(async()=>{for(const r of repos){if(!alive)return;try{const [sh,lg]=await Promise.all([getScreens(r),gh(`/repos/${r.full_name}/languages`).catch(()=>({}))]);if(alive)setData(d=>({...d,[r.full_name]:{shots:sh,langs:lg}}))}catch(e){}}})();return()=>{alive=false}},[repos.map(r=>r.full_name).join()]);
 return data;
}
function Deck({repos,secs,close}){
 const data=useDeckData(repos,secs);const [i,setI]=useState(0);
 const slides=[];
 if(repos.length>1){slides.push({k:"cover",render:()=>html`<div class="slide"><h3>Gitmapsite · Proje Portföyü</h3><h2 style=${{fontSize:46}}>${repos.length} açık kaynak proje</h2><p>İş kollarına göre seçilen projelerin işlevleri, kaynakları ve yayın gereksinimleri.</p><div class="chips" style=${{marginTop:20}}>${repos.map(r=>html`<span class="tag" style=${{fontSize:14}}>${symbolIcon(categorize(r).ic)} ${r.full_name}</span>`)}</div><div class="foot"><span>Gitmapsite</span><span>${new Date().toLocaleDateString("tr-TR")}</span></div></div>`})}
 repos.forEach(r=>{const c=categorize(r);const s=secs[r.full_name];const d=data[r.full_name]||{};const shots=(d.shots||[]).filter(x=>!/opengraph/.test(x.src));const lg=d.langs||{};const lt=Object.values(lg).reduce((a,b)=>a+b,0);const prof=deployProfile(r,s&&s.pkg);
  const F=html`<div class="foot"><span>${r.full_name}</span><span>Gitmapsite</span></div>`;
  slides.push({render:()=>html`<div class="slide"><h3>${symbolIcon(c.ic)} ${c.name}</h3><h2 style=${{fontSize:44}}>${r.name}</h2><p>${r.description||""}</p><div style=${{display:"flex",gap:40,marginTop:20}}><div><div class="big">${fmt(r.stargazers_count)}</div><span style=${{color:"var(--mut)"}}>yıldız</span></div><div><div class="big">${fmt(r.forks_count)}</div><span style=${{color:"var(--mut)"}}>fork</span></div><div><div class="big">${s?s.grade:"—"}</div><span style=${{color:"var(--mut)"}}>güvenlik</span></div></div>${F}</div>`});
  slides.push({render:()=>html`<div class="slide"><h3>Ne yapar?</h3><h2>Ürün özeti</h2><p>${r.description||"Açıklama girilmemiş."}</p><div class="chips">${(r.topics||[]).slice(0,12).map(t=>html`<span class="tag" style=${{fontSize:13}}>#${t}</span>`)}</div><p style=${{fontSize:15}}>Lisans: <b>${r.license?r.license.name:"Yok"}</b> · Son güncelleme: <b>${ago(r.pushed_at)}</b> · Açık konu: <b>${r.open_issues_count}</b></p>${F}</div>`});
  slides.push({render:()=>html`<div class="slide"><h3>Arayüz</h3><h2>Ekran görüntüleri</h2>${shots.length?html`<div class="sgrid">${shots.slice(0,4).map(x=>html`<img src=${x.src} onError=${e=>{e.target.style.visibility="hidden"}}/>`)}</div>`:html`<div class="sgrid" style=${{gridTemplateColumns:"1fr"}}><img src=${og(r.full_name)}/></div>`}${F}</div>`});
  slides.push({render:()=>html`<div class="slide"><h3>Teknoloji</h3><h2>Yığın ve yapı</h2><p>Altyapı: <b>${prof.fw}</b></p>${lt>0&&html`<div class="lang" style=${{height:22}}>${Object.entries(lg).slice(0,6).map(([k,v],j)=>html`<div style=${{width:(v/lt*100)+"%",background:["#e4ff3d","#a3e635","#22c55e","#f59e0b","#ef4444","#06b6d4"][j]}}></div>`)}</div><div style=${{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:10,fontSize:18,marginTop:10}}>${Object.entries(lg).slice(0,6).map(([k,v])=>html`<div><b>${k}</b> <span style=${{color:"var(--mut)"}}>${(v/lt*100).toFixed(1)}%</span></div>`)}</div>`}${F}</div>`});
  slides.push({render:()=>html`<div class="slide"><h3>Güvenlik</h3><h2>Güvenlik raporu ${s?html`<span class=${"grade g"+s.grade} style=${{fontSize:26,marginLeft:10}}>${s.grade} · ${s.score}/100</span>`:""}</h2>${s?html`<div style=${{display:"grid",gridTemplateColumns:"1fr 1fr",gap:"6px 24px",fontSize:15}}>${s.checks.slice(0,10).map(c=>html`<div><span style=${{color:c.lvl==="ok"?"#86efac":c.lvl==="bad"?"#fca5a5":c.lvl==="warn"?"#fcd34d":"#93c5fd"}}>●</span> <b>${c.title}</b> — <span style=${{color:"#b5b5ae"}}>${c.detail}</span></div>`)}</div>`:html`<p>Bu proje için güvenlik testi henüz çalıştırılmadı. Detay panelindeki Güvenlik sekmesinden başlatın.</p>`}${F}</div>`});
  slides.push({render:()=>html`<div class="slide"><h3>Canlıya alma planı</h3><h2>Nasıl yaparız?</h2><p style=${{fontSize:17}}>1. Fork & klonlama → 2. Güvenlik düzeltmeleri ve bağımlılık güncellemesi → 3. Türkçeleştirme, marka ve özel geliştirmeler → 4. Derleme: <b>${prof.cmd||"—"}</b> → 5. Yayın: <b>${prof.target}</b> → 6. Alan adı + SSL</p>${F}</div>`});
 });
 useEffect(()=>{const h=e=>{if(e.key==="ArrowRight")setI(x=>Math.min(slides.length-1,x+1));if(e.key==="ArrowLeft")setI(x=>Math.max(0,x-1));if(e.key==="Escape")close()};window.addEventListener("keydown",h);return()=>window.removeEventListener("keydown",h)},[slides.length]);
 const [all,setAll]=useState(false);
 return html`<div class="deck"><div class="deckbar"><b>Sunum</b><span style=${{color:"var(--mut)"}}>${i+1} / ${slides.length}</span><span style=${{flex:1}}></span>
  <button class="btn g s" onClick=${()=>setI(Math.max(0,i-1))}>◀</button><button class="btn g s" onClick=${()=>setI(Math.min(slides.length-1,i+1))}>▶</button>
  <button class="btn g s" onClick=${()=>setAll(!all)}>${all?"Tek slayt":"Tümünü göster"}</button>
  <button class="btn s" onClick=${()=>{setAll(true);setTimeout(()=>window.print(),400)}}>PDF olarak kaydet</button><button class="btn g s" onClick=${close}>✕</button></div>
  <div class="stage">${all?html`<div style=${{display:"flex",flexDirection:"column",gap:20,alignItems:"center",width:"100%"}}>${slides.map(s=>s.render())}</div>`:slides[i]&&slides[i].render()}</div></div>`;
}

/* ================= LİSTEM / KUYRUK / AYARLAR / GÜNCELLEMELER ================= */
function Compare({repos,secs,close}){
 const rows=[["İş kolu",r=>{const c=categorize(r);return c.ic+" "+c.name}],["Yıldız",r=>fmt(r.stargazers_count)],["Fork",r=>fmt(r.forks_count)],["Açık konu",r=>fmt(r.open_issues_count)],["Dil",r=>r.language||"—"],["Lisans",r=>!r.license?"Yok":r.license.spdx_id==="NOASSERTION"?"Özel / belirsiz":r.license.spdx_id],["Son güncelleme",r=>ago(r.pushed_at)],["Arşiv",r=>r.archived?"Evet":"Hayır"],["Güvenlik notu",r=>secs[r.full_name]?html`<span class=${"grade g"+secs[r.full_name].grade}>${secs[r.full_name].grade} · ${secs[r.full_name].score}</span>`:"Test edilmedi"],["Zafiyetli paket",r=>secs[r.full_name]?String(secs[r.full_name].vulns.length):"—"],["Yapı",r=>deployProfile(r,secs[r.full_name]&&secs[r.full_name].pkg).fw]];
 const best=[...repos].sort((a,b)=>((secs[b.full_name]||{}).score||0)-((secs[a.full_name]||{}).score||0)||b.stargazers_count-a.stargazers_count)[0];
 return html`<div class="box" style=${{overflowX:"auto"}}><div style=${{display:"flex",alignItems:"center",marginBottom:8}}><b>Karşılaştırma</b><span style=${{flex:1}}></span><button class="btn g s" onClick=${close}>Kapat</button></div>
  <table><thead><tr><th></th>${repos.map(r=>html`<th style=${{color:"var(--txt)"}}>${r.full_name}${best===r?html` <span class="tag"><${Icon} n="star" s=${16}/> öneri</span>`:""}</th>`)}</tr></thead>
  <tbody>${rows.map(([l,f])=>html`<tr><td style=${{color:"var(--mut)"}}>${l}</td>${repos.map(r=>html`<td>${f(r)}</td>`)}</tr>`)}</tbody></table>
  <p style=${{color:"var(--mut)",fontSize:12}}>Öneri: önce güvenlik puanı, eşitse yıldız sayısı esas alınır.</p></div>`;
}
function SavedView({saved,open,toggleSave,secs,present,runAll,busyAll,toast}){
 const arr=Object.values(saved);const [sel,setSel]=useState([]);const [cmp,setCmp]=useState(false);
 const togSel=f=>setSel(s=>s.includes(f)?s.filter(x=>x!==f):s.length>=4?s:[...s,f]);
 async function exp(kind){const rows=arr.map(r=>({proje:r.full_name,url:r.html_url,is_kolu:categorize(r).name,yildiz:r.stargazers_count,dil:r.language||"",lisans:r.license?r.license.spdx_id:"",son_guncelleme:r.pushed_at,guvenlik_notu:secs[r.full_name]?secs[r.full_name].grade:"",guvenlik_puani:secs[r.full_name]?secs[r.full_name].score:""}));
  const txt=kind==="json"?JSON.stringify(rows,null,2):[Object.keys(rows[0]).join(","),...rows.map(o=>Object.values(o).map(v=>'"'+String(v).replace(/"/g,'""')+'"').join(","))].join("\n");
  try{await navigator.clipboard.writeText(txt);toast(kind.toUpperCase()+" panoya kopyalandı")}catch(e){toast("Kopyalanamadı")}}
 return html`<div><h1>Listem</h1><p class="sub">Beğendiğiniz projeler. Toplu güvenlik testi ve toplu sunum buradan.</p>
  ${!arr.length?html`<div class="empty">Henüz proje eklemediniz. Kartlardaki ☆ ile ekleyin.</div>`:html`
  <div class="bar"><button class="btn" onClick=${()=>present(arr)}><${Icon} n="play" s=${16}/> Toplu sunum (${arr.length})</button><button class="btn g" disabled=${sel.length<2} onClick=${()=>setCmp(true)}><${Icon} n="scale" s=${16}/> Karşılaştır (${sel.length}/4)</button><button class="btn g" onClick=${()=>exp("csv")}>CSV kopyala</button><button class="btn g" onClick=${()=>exp("json")}>JSON kopyala</button><button class="btn g" disabled=${busyAll} onClick=${()=>runAll(arr)}>${busyAll?"Test ediliyor…":iconLabel("🛡️ Hepsini güvenlik testinden geçir")}</button></div>
  ${cmp&&sel.length>=2&&html`<${Compare} repos=${arr.filter(r=>sel.includes(r.full_name))} secs=${secs} close=${()=>setCmp(false)}/>`}
  <p class="sub" style=${{margin:"0 0 8px"}}>Karşılaştırmak için kartların altındaki kutucuğu işaretleyin.</p>
  <div class="grid">${arr.map(r=>html`<div key=${r.full_name}><${Card} r=${r} onOpen=${open} saved=${true} onSave=${toggleSave} sec=${secs[r.full_name]}/><label style=${{display:"flex",gap:6,alignItems:"center",padding:"6px 4px",color:"var(--mut)",fontSize:12,cursor:"pointer"}}><input type="checkbox" checked=${sel.includes(r.full_name)} onChange=${()=>togSel(r.full_name)}/> Karşılaştırmaya ekle</label></div>`)}</div>`}</div>`;
}
function Builds({builds,setBuilds,open,saved}){
 const ST=["Bekliyor","Geliştiriliyor","Test","Canlıda"];
 const upd=(full,patch)=>setBuilds(builds.map(b=>b.full===full?{...b,...patch,updated:new Date().toISOString()}:b));
 return html`<div><h1>Yapım Kuyruğu</h1><p class="sub">"Bu projeyi yap" dediğiniz projelerin geliştirme ve canlıya alma takibi.</p>
  ${!builds.length?html`<div class="empty">Kuyruk boş. Bir projenin "Bu projeyi yap" sekmesinden ekleyin.</div>`:html`<table><thead><tr><th>Proje</th><th>Yapı / Hedef</th><th>Durum</th><th>Canlı URL</th><th></th></tr></thead><tbody>
  ${builds.map(b=>html`<tr><td><b>${b.full}</b><div style=${{color:"var(--mut)",fontSize:12}}>${b.notes||"Ek geliştirme notu yok"}</div><div style=${{color:"var(--mut)",fontSize:11}}>Eklendi: ${new Date(b.created).toLocaleDateString("tr-TR")}</div></td><td>${b.fw}<div style=${{color:"var(--mut)",fontSize:12}}>${b.target}</div></td>
   <td><select aria-label="Proje durumu" class="in" value=${b.status} onChange=${e=>upd(b.full,{status:e.target.value})}>${ST.map(s=>html`<option>${s}</option>`)}</select></td>
   <td>${b.live?html`<a href=${b.live} target="_blank">${b.live.replace(/^https?:\/\//,"")}</a>`:html`<input aria-label="Yayın adresi" class="in" style=${{width:170}} placeholder="https://…" onKeyDown=${e=>{if(e.key==="Enter")upd(b.full,{live:e.target.value,status:"Canlıda"})}}/>`}</td>
   <td><button class="btn g s" onClick=${()=>setBuilds(builds.filter(x=>x.full!==b.full))}>Sil</button></td></tr>`)}</tbody></table>`}</div>`;
}
function Settings({toast}){
 const [t,setT]=useState(LS.get("token",""));
 return html`<div><h1>Ayarlar</h1><p class="sub">GitHub token isteğe bağlıdır; eklenirse saatlik limit 60'tan 5000'e çıkar. Token yalnızca bu tarayıcıda saklanır.</p>
  <div class="box"><b>GitHub Personal Access Token</b><p style=${{color:"var(--mut)",fontSize:12}}>github.com → Settings → Developer settings → Fine-grained token. Yetki gerekmez (yalnızca public okuma).</p>
  <div style=${{display:"flex",gap:8}}><input class="in" type="password" style=${{flex:1}} value=${t} onInput=${e=>setT(e.target.value)} aria-label="GitHub token" placeholder="github_pat_…"/><button class="btn" onClick=${()=>{LS.set("token",t.trim());toast("Kaydedildi")}}>Kaydet</button><button class="btn g" onClick=${()=>{LS.set("token","");setT("");toast("Silindi")}}>Sil</button></div></div>
  <div class="box"><b>Veri</b><p style=${{color:"var(--mut)",fontSize:12}}>Listem, güvenlik sonuçları ve yapım kuyruğu bu tarayıcıda saklanır.</p><button class="btn g" onClick=${()=>{["saved","secs","builds","q"].forEach(k=>LS.set(k,null));location.reload()}}>Tüm verileri sıfırla</button></div></div>`;
}
function Updates(){
 return html`<div><h1>Güncellemeler</h1><p class="sub">Gitmapsite'a eklenen her özellik burada sürüm sürüm listelenir. Mevcut sürüm: <b>v${VERSION}</b></p>
  ${CHANGELOG.map(c=>html`<div class="box"><div style=${{display:"flex",gap:10,alignItems:"center"}}><span class="tag" style=${{fontSize:13}}>v${c.v}</span><span style=${{color:"var(--mut)"}}>${new Date(c.date).toLocaleDateString("tr-TR",{day:"numeric",month:"long",year:"numeric"})}</span></div><ul style=${{lineHeight:1.8}}>${c.items.map(x=>html`<li>${x}</li>`)}</ul></div>`)}</div>`;
}

/* ================= v2.0 — UYGULAMA DÜNYASI ================= */
const SAFE_LIC=["MIT","Apache-2.0","BSD-3-Clause","BSD-2-Clause","ISC","0BSD","Unlicense","Zlib"];
const COPYLEFT=["GPL-2.0","GPL-3.0","AGPL-3.0","LGPL-2.1","LGPL-3.0","MPL-2.0","EUPL-1.2","OSL-3.0"];
function licInfo(r){const id=r.license&&r.license.spdx_id;
 if(!id||id==="NOASSERTION")return{ok:false,cls:"gD",txt:"Lisans belirsiz",tip:"Lisans yok/özel: ticari kullanım için sahibinden izin gerekir"};
 if(SAFE_LIC.includes(id))return{ok:true,cls:"gA",txt:"Satışa uygun · "+id,tip:"Kapalı kaynak ticari kullanım serbest; telif bildirimi korunmalı"};
 if(COPYLEFT.includes(id))return{ok:false,warn:true,cls:"gC",txt:"Kaynak paylaşımı · "+id,tip:id.startsWith("AGPL")?"Değiştirilmiş hâli internette sunulursa kaynak kodu kullanıcılarla paylaşılmalı":"Dağıtılırsa kaynak kodu aynı lisansla paylaşılmalı"};
 return{ok:false,cls:"gN",txt:"İncelenmeli · "+id,tip:"Lisans metni manuel kontrol edilmeli"};
}
const STORE_CATS=[
 {id:"randevu",ic:"📅",name:"Randevu & Rezervasyon",desc:"Kuaför, klinik, danışman, spor salonu randevu sistemleri",topics:["appointment-booking","booking-system"],tier:"is"},
 {id:"restoran",ic:"🍽️",name:"Restoran & Kafe",desc:"QR menü, sipariş, adisyon, paket servis",topics:["restaurant-management","pos-system"],tier:"is"},
 {id:"eticaret",ic:"🛒",name:"E-Ticaret Mağazası",desc:"Ürün kataloğu, sepet, ödeme, kargo",topics:["ecommerce-platform"],tier:"platform"},
 {id:"crm",ic:"📇",name:"CRM & Müşteri Takibi",desc:"Müşteri, teklif, satış hunisi, destek talepleri",topics:["crm","helpdesk"],tier:"is"},
 {id:"fatura",ic:"🧾",name:"Fatura & Ön Muhasebe",desc:"Fatura kesme, gelir-gider, cari hesap",topics:["invoice","accounting"],tier:"is"},
 {id:"stok",ic:"📦",name:"Stok & Depo",desc:"Ürün stok, depo, sayım, tedarik",topics:["inventory-management"],tier:"is"},
 {id:"egitim",ic:"🎓",name:"Eğitim & Okul",desc:"Online kurs, öğrenci yönetimi, sınav",topics:["lms","school-management"],tier:"platform"},
 {id:"otel",ic:"🏨",name:"Otel & Emlak",desc:"Oda rezervasyonu, emlak ilan sitesi",topics:["hotel-management","real-estate"],tier:"is"},
 {id:"saglik",ic:"🏥",name:"Klinik & Sağlık",desc:"Hasta kaydı, muayene, randevu",topics:["clinic-management","hospital-management"],tier:"is"},
 {id:"proje",ic:"✅",name:"Proje & Görev",desc:"Kanban, görev takibi, ekip yönetimi",topics:["project-management"],tier:"is"},
 {id:"ik",ic:"👥",name:"İK & Personel",desc:"İzin, personel, bordro takibi",topics:["hrms"],tier:"is"},
 {id:"ai",ic:"🤖",name:"Yapay Zeka Asistanı",desc:"Sohbet botu, müşteri asistanı, AI arayüzleri",topics:["ai-chatbot"],tier:"is"},
 {id:"kurumsal",ic:"🏢",name:"Kurumsal Site & Blog",desc:"Firma sitesi, blog, içerik yönetimi",topics:["headless-cms","landing-page-template"],tier:"site"},
 {id:"portfolyo",ic:"🎨",name:"Portfolyo & Kişisel Site",desc:"CV, portfolyo, kişisel marka sitesi",topics:["portfolio-template"],tier:"site"},
 {id:"saas",ic:"🚀",name:"SaaS Başlangıç Kiti",desc:"Üyelik, abonelik ve ödeme altyapılı SaaS iskeleti",topics:["saas-boilerplate"],tier:"platform"}
];
const DEFAULT_PRICES={site:2490,is:7490,platform:19900,mobil:12900,bakim:690,ai:390,hosting:249,domain:0,kurulumAI:0};
const TIERS={site:{name:"Hızlı Site",gun:"1–3 gün",ic:"⚡"},is:{name:"İş Uygulaması",gun:"5–10 gün",ic:"💼"},platform:{name:"Gelişmiş Platform",gun:"2–4 hafta",ic:"🏗️"}};
const AI_ADDONS=[
 {id:"asistan",ic:"💬",name:"Müşteri asistanı",desc:"Sitenizde 7/24 soru yanıtlayan, işletmenizi tanıyan sohbet botu",mult:1},
 {id:"icerik",ic:"✍️",name:"İçerik üretici",desc:"Ürün açıklaması, blog, sosyal medya metni tek tıkla",mult:1},
 {id:"arama",ic:"🔎",name:"Akıllı arama & öneri",desc:"Müşteriye doğal dille arama ve kişisel ürün önerisi",mult:1},
 {id:"belge",ic:"📄",name:"Belge & fatura okuma",desc:"Fatura/form fotoğrafından bilgileri otomatik çıkarır",mult:1.5},
 {id:"gorsel",ic:"🖼️",name:"Görsel üretimi",desc:"Ürün/kampanya görselleri yapay zekâ ile",mult:1.5},
 {id:"whatsapp",ic:"📱",name:"WhatsApp asistanı",desc:"WhatsApp Business üzerinden otomatik yanıt (Meta onayı gerekir)",mult:2}
];
const ORDER_ST=["Yeni talep","Teklif gönderildi","Ödeme alındı","Geliştiriliyor","Test","Web'de yayında","Mağazaya gönderildi","Mağazada"];
let siteSettings=null;
const getBusiness=()=>siteSettings?.business ?? LS.get("settings",{}) ?? {};
const getPrices=()=>({...DEFAULT_PRICES,...(siteSettings?.prices ?? LS.get("prices",{}))});
const tl=n=>new Intl.NumberFormat("tr-TR").format(Math.round(n))+" ₺";
function tierOf(r,cat){if(cat)return cat.tier;const t=(r.topics||[]).join(" ");if(/portfolio|landing|blog|static-site/.test(t))return"site";if(/ecommerce|erp|lms|marketplace|multivendor/.test(t))return"platform";return"is"}

async function loadCategory(cat,force){
 const key="cat_"+cat.id;const c=LS.get(key,null);
 if(c&&!force&&Date.now()-c.t<864e5)return c.items;
 let items=[];const seen=new Set();
 for(const tp of cat.topics){const j=await gh(`/search/repositories?q=${encodeURIComponent("topic:"+tp+" stars:>=20 archived:false")}&sort=stars&order=desc&per_page=40`);
  for(const r of j.items){if(!seen.has(r.full_name)){seen.add(r.full_name);items.push(r)}}}
 items.sort((a,b)=>b.stargazers_count-a.stargazers_count);
 const slim=items.map(r=>({id:r.id,full_name:r.full_name,name:r.name,html_url:r.html_url,description:r.description,topics:r.topics,language:r.language,stargazers_count:r.stargazers_count,forks_count:r.forks_count,open_issues_count:r.open_issues_count,license:r.license,pushed_at:r.pushed_at,homepage:r.homepage,default_branch:r.default_branch,archived:r.archived,owner:{login:r.owner&&r.owner.login}}));
 LS.set(key,{t:Date.now(),items:slim});return slim;
}

const LANG_COL={JavaScript:"#f1e05a",TypeScript:"#3178c6",Python:"#3572A5",PHP:"#777bb4",Java:"#b07219",Go:"#00ADD8",Ruby:"#701516","C#":"#178600",Vue:"#41b883",HTML:"#e34c26",CSS:"#563d7c",Dart:"#00B4AB",Kotlin:"#A97BFF",Swift:"#F05138",Rust:"#dea584",Svelte:"#ff3e00",Elixir:"#6e4a7e"};
const LIC_IC={gA:["shield","#30d158"],gC:["alert","#ff9f0a"],gD:["lock","#8e8e93"],gN:["search","#8e8e93"]};
const licLabel=li=>li.txt;
const STATIC_LANG=["HTML","CSS","JavaScript","TypeScript","Vue","Svelte"];
function RepoAvatar({r,size=60}){const [bad,setBad]=useState(false);const o=(r.owner&&r.owner.login)||r.full_name.split("/")[0];
 return bad?html`<${AppIcon2} emoji="box" color=${LANG_COL[r.language]||"#5e5ce6"} size=${size}/>`:html`<img class="hk-av" style=${{width:size,height:size,borderRadius:size*.2237}} src=${"https://github.com/"+o+".png?size="+size*2} alt="" loading="lazy" onError=${()=>setBad(true)}/>`}
function RepoShot({r,onClick,readmeOnly=false}){const fallback=readmeOnly?"":og(r.full_name);const [src,setSrc]=useState(()=>{const c=RIMG.get(r);return c===undefined?null:(c||fallback)});const [st,setSt]=useState("load");const ref=useRef(null);
 useEffect(()=>{if(src!==null)return;const el=ref.current;if(!el)return;let gone=false;const io=new IntersectionObserver(es=>{if(es.some(e=>e.isIntersecting)){io.disconnect();repoImage(r).then(u=>{if(!gone)setSrc(u||fallback)}).catch(()=>{if(!gone)setSrc(fallback)})}},{rootMargin:"300px"});io.observe(el);return()=>{gone=true;io.disconnect()}},[r.full_name]);
 const isOg=src&&/opengraph/.test(src);
 return html`<div ref=${ref} class=${"hk-shot "+(src===""?"bad":st)+(isOg?" og":" real")} onClick=${onClick}>${src&&st!=="bad"&&html`<img loading="lazy" src=${src} referrerPolicy="no-referrer" alt=${r.name+(isOg?" GitHub proje kartı":" README görseli")} onLoad=${()=>setSt("ok")} onError=${()=>{if(!isOg&&!readmeOnly){setSrc(fallback);setSt("load")}else setSt("bad")}}/>`}${(st==="bad"||src==="")&&html`<div class="hk-ph"><${Icon} n="image" s=${18}/><span>README görseli yok</span></div>`}${src&&!isOg&&st==="ok"&&html`<span class="hk-real">README görseli</span>`}</div>`}
function StoreCard({r,cat,onPick,onDetail,sec}){
 const li=licInfo(r);const P=getPrices();const tr=tierOf(r,cat);const [ic,col]=LIC_IC[li.cls]||LIC_IC.gN;const demo=r.homepage&&/^https?:/.test(r.homepage)?r.homepage:null;
 const canTry=STATIC_LANG.includes(r.language);const owner=(r.owner&&r.owner.login)||r.full_name.split("/")[0];
 return html`<article class="hk">
  <div class="hk-top" onClick=${()=>onDetail(r)}>
   <${RepoAvatar} r=${r}/>
   <div class="hk-tt"><b title=${r.full_name}>${r.name}</b><span>${owner}</span><span class="hk-cat">${cat.name}</span></div>
   <${ScoreBadge} s=${repoScore(r,sec)}/>
   <button class="getbtn" disabled=${!li.ok&&!li.warn} title=${li.ok||li.warn?"Kurulum ve markalama talebi oluştur":"Lisans belirsiz: ticari kullanım için uygun değil"} onClick=${e=>{e.stopPropagation();onPick(r,cat)}}>İste</button>
  </div>
  <p class="hk-d">${r.description||"Açıklama yok"}</p>
  <div class="hk-stats">
   <div><b><${Icon} n="star" s=${12}/> ${fmt(r.stargazers_count)}</b><span>yıldız</span></div>
   <div><b>${r.language?html`<i style=${{background:LANG_COL[r.language]||"#8e8e93"}}></i>${r.language}`:"—"}</b><span>dil</span></div>
   <div><b>${String(ago(r.pushed_at)).replace(/ önce$/,"")}</b><span>güncellendi</span></div>
   <div><b>${fmt(r.forks_count||0)}</b><span>çatal</span></div>
  </div>
  <${RepoShot} r=${r} onClick=${()=>onDetail(r)}/>
  <div class="hk-lic" title=${li.tip}><${Icon} n=${ic} s=${14} c=${col}/><span>${licLabel(li)}</span>${sec&&sec.score!=null&&html`<span class="hk-sec"><${Icon} n="shield" s=${13}/> Güvenlik ${sec.score}</span>`}</div>
  <div class="hk-f"><div class="hk-p"><span>Kurulum dahil</span><b>${tl(P[tr])}<small>’den</small></b></div><span style=${{flex:1}}></span>
   ${canTry&&html`<button class="btn g s" title="Depoyu Gitmapp'te önizle, bağımlılıkları kontrol et" onClick=${()=>dispatchEvent(new CustomEvent("gm:gh",{detail:{url:"github.com/"+r.full_name}}))}><${Icon} n="eye" s=${14}/> Önizle</button>`}
   ${demo&&html`<a class="btn g s" href=${demo} target="_blank" rel="noopener"><${Icon} n="play" s=${13}/> Demo</a>`}
   <button class="btn g s" onClick=${()=>onDetail(r)}>İncele</button></div>
 </article>`;
}

function StoreHome({openCat,goWizard}){
 return html`<div>
  <div style=${{background:"linear-gradient(135deg,#20201f,#1b1b1a)",border:"1px solid #353533",borderRadius:16,padding:"34px 32px",marginBottom:20,position:"relative",overflow:"hidden"}}>
   <div style=${{fontSize:13,letterSpacing:".12em",color:"#93C5FD",fontWeight:700}}>UYGULAMA DÜNYASI</div>
   <h1 style=${{fontSize:32,margin:"8px 0 10px",lineHeight:1.2,color:"#FFFFFF"}}>İşletmenize uygulama, günler içinde yayında</h1>
   <p style=${{color:"#d1d1c9",fontSize:16,maxWidth:640,lineHeight:1.6,margin:0}}>Binlerce hazır açık kaynak uygulamadan birini seçin. Lisansını ve güvenliğini biz kontrol ederiz, markanıza göre özelleştiririz, alan adı ve sunucuyla yayına alırız. İsterseniz App Store ve Google Play'e kadar götürürüz. Teknik bilgi gerekmez.</p>
   <div style=${{display:"flex",gap:10,marginTop:20,flexWrap:"wrap"}}><button class="btn" style=${{padding:"12px 20px",fontSize:15}} onClick=${()=>goWizard(null)}><${Icon} n="sparkles" s=${16}/> Uygulamamı oluştur</button><a class="btn g" style=${{padding:"12px 20px",fontSize:15}} href="#paketler">Paketler ve fiyatlar</a></div>
  </div>
  <div class="stat">${[["1","Seç","Hazır uygulamalardan birini seçin ya da fikrinizi anlatın"],["2","Özelleştir","İsim, logo, renk, özellikler ve yapay zekâ eklentileri"],["3","Yayınla","Alan adı + Hostinger sunucusu + SSL, biz kuruyoruz"],["4","Mağazaya","İsterseniz Android ve iOS uygulaması olarak yayın"]].map(([n,t,d])=>html`<div class="st"><b style=${{color:"var(--acc)"}}>${n}. ${t}</b><span>${d}</span></div>`)}</div>
  <h2>Kategoriler</h2>
  <div class="grid" style=${{gridTemplateColumns:"repeat(auto-fill,minmax(230px,1fr))"}}>${STORE_CATS.map(c=>html`<div class="card" style=${{padding:16,gap:6}} onClick=${()=>openCat(c)}><div style=${{fontSize:30}}>${symbolIcon(c.ic,26)}</div><b style=${{fontSize:15}}>${c.name}</b><span style=${{color:"var(--mut)",fontSize:12.5,lineHeight:1.45}}>${c.desc}</span><span class="tag" style=${{alignSelf:"flex-start",marginTop:4}}>${symbolIcon(TIERS[c.tier].ic)} ${TIERS[c.tier].name}</span></div>`)}</div>
  <div class="box" style=${{marginTop:20,display:"flex",gap:20,flexWrap:"wrap",color:"var(--mut)",fontSize:13}}><span><${Icon} n="shield" s=${16}/> Her uygulama güvenlik testinden geçer</span><span><${Icon} n="scale" s=${16}/> Lisans kontrolü: sadece satışa uygun kodlar</span><span><${Icon} n="globe" s=${16}/> Alan adı + SSL + Hostinger sunucusu</span><span><${Icon} n="phone" s=${16}/> Android & iOS yayın desteği</span><span><${Icon} n="bot" s=${16}/> Yapay zekâ eklentileri</span></div>
 </div>`;
}

function StoreCat({cat,back,onPick,onDetail,secs,toast}){
 const [items,setItems]=useState(null);const [onlySafe,setOnlySafe]=useState(true);const [onlyDemo,setOnlyDemo]=useState(false);const [q,setQ]=useState("");const [sort,setSort]=useState("skor");const [lang,setLang]=useState("");
 const load=f=>{setItems(null);loadCategory(cat,f).then(setItems).catch(e=>{toast(e.message);setItems([])})};
 useEffect(()=>{load(false);track("category_view",{category:cat.id})},[cat.id]);
 useEffect(()=>{if(q.trim().length<3)return;const t=setTimeout(()=>track("search",{query:q.trim(),category:cat.id}),1500);return()=>clearTimeout(t)},[q]);
 let list=items||[];if(onlySafe)list=list.filter(r=>licInfo(r).ok);if(onlyDemo)list=list.filter(r=>r.homepage&&/^https?:/.test(r.homepage));if(lang)list=list.filter(r=>r.language===lang);
 if(q){const ql=q.toLocaleLowerCase("tr");list=list.filter(r=>((r.name||"")+" "+(r.description||"")+" "+(r.topics||[]).join(" ")).toLocaleLowerCase("tr").includes(ql))}
 list=[...list].sort(sort==="skor"?(a,b)=>repoScore(b,secs[b.full_name]).score-repoScore(a,secs[a.full_name]).score:sort==="new"?(a,b)=>new Date(b.pushed_at)-new Date(a.pushed_at):sort==="fork"?(a,b)=>(b.forks_count||0)-(a.forks_count||0):(a,b)=>b.stargazers_count-a.stargazers_count);
 const langs=[...new Set((items||[]).map(r=>r.language).filter(Boolean))].slice(0,8);
 const tg=(on,set,l,ic)=>html`<button type="button" class=${"hk-tg"+(on?" on":"")} aria-pressed=${on} onClick=${()=>set(!on)}><span class="hk-sw"><i></i></span>${ic&&html`<${Icon} n=${ic} s=${14}/>`}${l}</button>`;
 return html`<div class="hkp">
  <button class="hk-back" onClick=${back}><${Icon} n="chevLeft" s=${16}/> Hazır Kodlar</button>
  <header class="hk-head"><${AppIcon2} emoji=${cat.ic} color=${APP_COLORS[STORE_CATS.indexOf(cat)%9]} size=${64}/><div><h1>${cat.name}</h1><p>${cat.desc}</p><span class="hk-tier">${TIERS[cat.tier].name} paketinden · hazırlık ${TIERS[cat.tier].gun}</span></div></header>
  <div class="hk-bar">
   <label class="hk-q"><${Icon} n="search" s=${16}/><input placeholder="Bu kategoride ara" value=${q} onInput=${e=>setQ(e.target.value)}/>${q&&html`<button aria-label="Aramayı temizle" onClick=${()=>setQ("")}><${Icon} n="x" s=${14}/></button>`}</label>
   ${tg(onlySafe,setOnlySafe,"Satışa uygun lisans","shield")}${tg(onlyDemo,setOnlyDemo,"Canlı demolu","play")}
   <div class="seg hk-sort">${[["skor","Skor"],["pop","Popüler"],["new","Yeni"],["fork","Çok kullanılan"]].map(([k,l])=>html`<button key=${k} class=${sort===k?"on":""} onClick=${()=>setSort(k)}>${l}</button>`)}</div>
   <button class="ib" title="Listeyi yenile" onClick=${()=>load(true)}><${Icon} n="refresh" s=${15}/></button></div>
  ${langs.length>1&&html`<div class="hk-langs"><button class=${"chip"+(!lang?" on":"")} onClick=${()=>setLang("")}>Tüm diller</button>${langs.map(l=>html`<button key=${l} class=${"chip"+(lang===l?" on":"")} onClick=${()=>setLang(lang===l?"":l)}><i class="hk-ld" style=${{background:LANG_COL[l]||"#8e8e93"}}></i>${l}</button>`)}</div>`}
  ${items===null?html`<div class="hk-grid">${[0,1,2,3,4,5].map(i=>html`<div class="hk sk" key=${i}><div class="hk-top"><span class="skb a"></span><span class="skb t"></span></div><span class="skb l"></span><span class="skb l s"></span><span class="skb m"></span></div>`)}</div>`
   :!list.length?html`<div class="hk-empty"><${Icon} n="search" s=${28}/><b>Bu filtrelerle uygulama bulunamadı</b><span>Filtreleri gevşetebilir ya da fikrini anlatıp sıfırdan yaptırabilirsin.</span><button class="btn g s" onClick=${()=>{setOnlySafe(false);setOnlyDemo(false);setLang("");setQ("")}}>Filtreleri temizle</button></div>`
   :html`<p class="hk-n">${list.length} uygulama${onlySafe?" · hepsi ticari kullanıma uygun lisanslı":""}</p>${sort==="skor"?["A","B","C","D"].map(g=>{const sub=list.filter(r=>repoScore(r,secs[r.full_name]).grade===g);return sub.length?html`<section key=${g} class="hk-grp"><h3 style=${{"--c":GRADE_META[g][1]}}><i></i>${g} · ${GRADE_META[g][0]}<span>${sub.length}</span></h3><div class="hk-grid">${sub.map(r=>html`<${StoreCard} key=${r.full_name} r=${r} cat=${cat} onPick=${onPick} onDetail=${onDetail} sec=${secs[r.full_name]}/>`)}</div></section>`:""}):html`<div class="hk-grid">${list.map(r=>html`<${StoreCard} key=${r.full_name} r=${r} cat=${cat} onPick=${onPick} onDetail=${onDetail} sec=${secs[r.full_name]}/>`)}</div>`}`}
  <div class="hk-note"><${Icon} n="help" s=${15}/><span><b>Nasıl çalışır?</b> “İste” dediğinde proje lisansı ve güvenliği kontrol edilir, markana göre özelleştirilir, alan adı ve SSL ile yayına alınır. HTML/JS projelerini “Önizle” ile hemen Gitmapp'te deneyebilir, beğenirsen projeyi devralabilirsin.</span></div>
 </div>`;
}

function Packages({goWizard,go}){
 const P=getPrices();
 const rows=[["site","Tek sayfa / kurumsal site, portfolyo, blog",["Hazır tasarım + markanıza uyarlama","Alan adı bağlama + SSL","Mobil uyumlu","İletişim formu, harita, WhatsApp butonu"]],["is","Randevu, CRM, stok, fatura, restoran gibi iş uygulamaları",["Hızlı Site paketindeki her şey","Kullanıcı girişi ve yönetim paneli","Türkçeleştirme ve logo/renk","Veritabanı kurulumu ve yedekleme","Güvenlik testi + bağımlılık güncellemesi"]],["platform","E-ticaret, eğitim platformu, SaaS, çok kullanıcılı sistemler",["İş Uygulaması paketindeki her şey","Ödeme altyapısı (PayTR / iyzico)","Özel geliştirmeler (2 hafta dahil)","Performans ve ölçeklendirme ayarları"]]];
 return html`<div><h1>Paketler ve Fiyatlar</h1><p class="sub">Tek seferlik kurulum ücreti + isteğe bağlı aylık hizmetler. Fiyatlara KDV dahil değildir.</p>
  <div class="box" style=${{margin:"0 0 16px",borderColor:"var(--acc)",display:"flex",alignItems:"center",justifyContent:"space-between",gap:14,flexWrap:"wrap"}}>
   <div style=${{flex:"1 1 300px"}}>
    <span class="tag" style=${{background:"var(--acc)",color:"var(--on-acc)",border:0,marginBottom:6}}>YENİ · STORE &amp; WEB ÖMÜR BOYU LİSANS</span>
    <div style=${{fontSize:19,fontWeight:800}}>Gitmapp Pro — $199 <small style=${{fontSize:12,fontWeight:500,color:"var(--mut)"}}>tek seferlik · abonelik yok</small></div>
    <p style=${{margin:"4px 0 0",fontSize:13,color:"var(--mut)"}}>Tüm Gitmapp Sahne modları (Geliştirici, Asistan Oluşturucu, Eğlenceli Gitmapp), 2.000 başlangıç kredisi, BYOK ve Google Play / App Store yayın paketi dahil.</p>
   </div>
   <div style=${{display:"flex",gap:8,flexWrap:"wrap"}}>
    <button type="button" class="btn s" onClick=${()=>dispatchEvent(new Event("gm:buy-pro"))}><${Icon} n="gem" s=${14}/> $199 Pro Satın Al</button>
    <button type="button" class="btn g s" onClick=${()=>go?go("pro"):(location.hash="#pro")}>Detayları İncele</button>
   </div>
  </div>
  <div class="grid">${rows.map(([k,d,f],i)=>html`<div class="box" style=${{display:"flex",flexDirection:"column",gap:8,margin:0,borderColor:i===1?"var(--acc)":"var(--line)"}}>
   ${i===1?html`<span class="tag" style=${{alignSelf:"flex-start",background:"var(--acc)",color:"var(--on-acc)",border:0}}>En çok tercih edilen</span>`:""}
   <div style=${{fontSize:28}}>${symbolIcon(TIERS[k].ic,26)}</div><b style=${{fontSize:18}}>${TIERS[k].name}</b><span style=${{color:"var(--mut)"}}>${d}</span>
   <div><span style=${{fontSize:28,fontWeight:800}}>${tl(P[k])}</span><span style=${{color:"var(--mut)"}}> tek sefer</span></div><span style=${{color:"var(--mut)",fontSize:12}}>Teslim: ${TIERS[k].gun}</span>
   <ul style=${{paddingLeft:18,lineHeight:1.8,margin:"6px 0",flex:1}}>${f.map(x=>html`<li>${x}</li>`)}</ul>
   <button class=${"btn"+(i===1?"":" g")} onClick=${()=>goWizard(null,k)}>Bu paketle başla</button></div>`)}</div>
  <h2>Ek hizmetler</h2>
  <table><tbody>
   <tr><td><${Icon} n="phone" s=${16}/> <b>Mobil uygulama</b> (Android + iOS paketleme ve mağaza başvurusu)</td><td><b>${tl(P.mobil)}</b> tek sefer</td></tr>
   <tr><td><${Icon} n="wrench" s=${16}/> <b>Bakım ve güncelleme</b> (güvenlik yamaları, yedek, küçük değişiklikler)</td><td><b>${tl(P.bakim)}</b> / ay</td></tr>
   <tr><td><${Icon} n="globe" s=${16}/> <b>Barındırma</b> (Hostinger sunucusu, biz yönetiriz)</td><td><b>${tl(P.hosting)}</b> / ay</td></tr>
   <tr><td><${Icon} n="bot" s=${16}/> <b>Yapay zekâ eklentisi</b> (her eklenti, temel kullanım dahil)</td><td><b>${tl(P.ai)}</b> / ay'dan</td></tr>
  </tbody></table>
  <div class="box" style=${{marginTop:14,fontSize:13,color:"var(--mut)",lineHeight:1.7}}><b style=${{color:"var(--txt)"}}>Mağaza ücretleri hakkında:</b> Apple Developer Program yıllık 99 $, Google Play tek seferlik 25 $'dır ve hesaplar <b>sizin adınıza</b> açılır (Apple kuralı 4.2.6 gereği şablon tabanlı uygulamalar içerik sahibinin kendi hesabından gönderilmelidir). Uygulamanızı mağazada ücretli satarsanız ilk 1 milyon $ gelirde mağaza komisyonu genellikle %15'tir.</div>
 </div>`;
}

function AiGuide(){
 return html`<div><h1>Yapay Zekâ Destekleri</h1><p class="sub">Uygulamanıza eklenebilecek yapay zekâ özellikleri ve hangi işte hangi modelin kullanılacağı.</p>
  <div class="grid">${AI_ADDONS.map(a=>html`<div class="box" style=${{margin:0}}><div style=${{fontSize:26}}>${symbolIcon(a.ic,26)}</div><b>${a.name}</b><p style=${{color:"var(--mut)",fontSize:13,lineHeight:1.5}}>${a.desc}</p><b>${tl(getPrices().ai*a.mult)}</b><span style=${{color:"var(--mut)"}}> / ay'dan</span></div>`)}</div>
  <h2>Hangi işe hangi model?</h2>
  <table><thead><tr><th>İş</th><th>Model sınıfı</th><th>Neden</th></tr></thead><tbody>
   <tr><td>SSS yanıtlama, sınıflandırma, kısa metin</td><td>Hızlı akış katmanı</td><td>En ekonomik ve en hızlı; günlük binlerce mesajda maliyet düşük kalır</td></tr>
   <tr><td>Ürün açıklaması, blog, e-posta</td><td>Dengeli akış katmanı</td><td>Türkçe yazım kalitesi ve marka tonu için dengeli</td></tr>
   <tr><td>Belge okuma, uzun rapor, karmaşık analiz</td><td>Derin analiz katmanı</td><td>Az ama kritik işlerde doğruluk öncelikli</td></tr>
   <tr><td>Görsel üretimi</td><td>Görsel stüdyosu</td><td>Kampanya ve ürün görselleri</td></tr>
  </tbody></table>
  <div class="box" style=${{marginTop:14,lineHeight:1.7}}><b>Yapay zekâ altyapısı: Antigravity · Neon Orkestra</b><br/>Tüm uygulamalarınız için doğru motor arka planda otomatik seçilir. Hız, maliyet dengesi ve doğrulama derinliği yönetici tarafından belirlenir.</div>
  <div class="box" style=${{lineHeight:1.7}}><b>Maliyet kontrolü</b><ul style=${{margin:"6px 0",paddingLeft:18}}><li>Her müşteriye aylık kullanım limiti ve limit aşımında uyarı</li><li>Sık tekrar eden istemlerde önbellek (cache) kullanımı</li><li>Basit işi küçük modele, zor işi büyük modele yönlendirme</li></ul>
  <b>KVKK ve mağaza kuralları</b><ul style=${{margin:"6px 0",paddingLeft:18}}><li>Kullanıcı verisinin yapay zekâ sağlayıcısına gönderildiği gizlilik politikasında açıkça yazılmalı</li><li>Mobil uygulamalarda üçüncü taraf yapay zekâya veri paylaşımı kullanıcıya bildirilmeli; aksi hâlde mağaza reddi riski var</li></ul></div>
 </div>`;
}

function Wizard({pick,setPick,orders,setOrders,toast,go,uid}){
 const P=getPrices();const S=getBusiness();
 const [step,setStep]=useState(0);
 const [f,setF]=useState(()=>Object.assign({tier:pick&&pick.tier||"is",idea:"",brand:"",slogan:"",color:"#5e5ce6",sector:"",domain:"",hosting:"biz",mobile:"yok",paid:false,price:"",ai:[],bakim:true,name:"",phone:"",email:"",note:""},pick&&pick.tier?{tier:pick.tier}:{}));
 const u=(k,v)=>setF(o=>({...o,[k]:v}));
 const repo=pick&&pick.repo;
 const total=P[f.tier]+(f.mobile!=="yok"?P.mobil:0);
 const monthly=(f.bakim?P.bakim:0)+(f.hosting==="biz"?P.hosting:0)+f.ai.reduce((a,id)=>a+P.ai*AI_ADDONS.find(x=>x.id===id).mult,0);
 const steps=["Uygulama","Marka","Özellikler & AI","Yayın","Mobil","Özet"];
 const can=[()=>repo||f.idea.trim().length>10,()=>f.brand.trim(),()=>true,()=>true,()=>true,()=>f.name.trim()&&(f.phone.trim()||f.email.trim())];
 const [sending,setSending]=useState(false);
 async function submit(){
  const o={id:"GM-"+Date.now().toString(36).toUpperCase(),created:new Date().toISOString(),status:ORDER_ST[0],repo:repo?{full_name:repo.full_name,html_url:repo.html_url,license:repo.license&&repo.license.spdx_id,language:repo.language}:null,...f,total,monthly};
  if(API_ON){setSending(true);try{await api("POST","/api/orders",o);o.db=true}catch(e){setSending(false);toast("Talep kaydedilemedi: "+e.message);return}setSending(false)}
  track("wizard_submit",{category:pick&&pick.cat||null,repo:repo?repo.full_name:null,meta:{tier:o.tier,mobile:o.mobile,ai:o.ai}});
  setOrders([o,...orders]);
  const txt=orderText(o);
  if(S.whatsapp){const num=S.whatsapp.replace(/\D/g,"");window.open(`https://wa.me/${num}?text=${encodeURIComponent(txt)}`,"_blank")}
  toast("Talebiniz alındı: "+o.id);setPick(null);go("siparislerim");
 }
 const Opt=({k,v,t,d})=>html`<button type="button" class="box" aria-pressed=${f[k]===v} style=${{margin:0,cursor:"pointer",width:"100%",textAlign:"left",font:"inherit",color:"var(--txt, inherit)",borderWidth:f[k]===v?2:1,borderStyle:"solid",borderColor:f[k]===v?"#2563EB":"var(--line)",background:f[k]===v?"color-mix(in srgb, #2563EB 12%, var(--card))":"var(--card)"}} onClick=${()=>u(k,v)}><b>${iconLabel(t)}</b><div style=${{color:"var(--mut)",fontSize:12.5,marginTop:4,lineHeight:1.5}}>${d}</div></button>`;
 return html`<div><h1>Uygulamamı Oluştur</h1><p class="sub">Birkaç adımda ihtiyacınızı anlatın; teklifinizi ve yol haritanızı hazırlayalım.</p>
  <div class="chips">${steps.map((s,i)=>html`<span class=${"chip"+(i===step?" on":"")} onClick=${()=>{if(i<step||steps.slice(0,i).every((_,j)=>can[j]()))setStep(i)}}>${i+1}. ${s}</span>`)}</div>
  <div class="box" style=${{padding:20}}>
  ${step===0&&html`<div>${repo?html`<div style=${{display:"flex",gap:14,alignItems:"center",flexWrap:"wrap"}}><img src=${og(repo.full_name)} style=${{width:220,borderRadius:10,border:"1px solid var(--line)"}}/><div style=${{flex:1,minWidth:200}}><div style=${{color:"var(--mut)",fontSize:12}}>Seçtiğiniz hazır uygulama</div><b style=${{fontSize:18}}>${repo.name}</b><p style=${{color:"var(--mut)"}}>${repo.description||""}</p><span class=${"grade "+licInfo(repo).cls}>${licInfo(repo).txt}</span> <button class="btn g s" onClick=${()=>setPick(null)}>Seçimi kaldır</button></div></div>`
    :html`<p>Hazır bir uygulama seçmediniz. Fikrinizi anlatın, size en uygun hazır kodu biz bulalım ya da sıfırdan yapalım.</p><div style=${{display:"flex",gap:8}}><a class="btn g" href="#dunya"><${Icon} n="globe" s=${16}/> Uygulama Dünyası'ndan seç</a></div>`}
    <h2>Ne yapmak istiyorsunuz?</h2><textarea class="in" aria-label="Uygulama fikrin" style=${{width:"100%",minHeight:90}} placeholder="ör. Kuaför salonum için müşterilerin online randevu alabileceği, SMS hatırlatması olan bir uygulama istiyorum…" value=${f.idea} onInput=${e=>u("idea",e.target.value)}></textarea>
    <h2>Paket</h2><div class="grid" style=${{gridTemplateColumns:"repeat(auto-fill,minmax(200px,1fr))"}}>${Object.keys(TIERS).map(k=>html`<${Opt} k="tier" v=${k} t=${TIERS[k].ic+" "+TIERS[k].name+" · "+tl(P[k])} d=${"Teslim "+TIERS[k].gun}/>`)}</div></div>`}
  ${step===1&&html`<div style=${{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12}}>
    <label>Uygulama / marka adı *<input class="in" style=${{width:"100%",marginTop:4}} value=${f.brand} onInput=${e=>u("brand",e.target.value)} placeholder="ör. Salon Elif"/></label>
    <label>Sektör<input class="in" style=${{width:"100%",marginTop:4}} value=${f.sector} onInput=${e=>u("sector",e.target.value)} placeholder="ör. Güzellik salonu"/></label>
    <label>Slogan<input class="in" style=${{width:"100%",marginTop:4}} value=${f.slogan} onInput=${e=>u("slogan",e.target.value)} placeholder="ör. Güzelliğiniz bir tık uzakta"/></label>
    <label>Ana renk<div style=${{display:"flex",gap:8,marginTop:4}}><input type="color" value=${f.color} onInput=${e=>u("color",e.target.value)} style=${{width:50,height:38,border:0,background:"none"}}/><input class="in" style=${{flex:1}} value=${f.color} onInput=${e=>u("color",e.target.value)}/></div></label>
    <div style=${{gridColumn:"1/-1"}}><div style=${{color:"var(--mut)",fontSize:12,marginBottom:6}}>Önizleme</div><div style=${{borderRadius:12,overflow:"hidden",border:"1px solid var(--line)",maxWidth:420}}><div style=${{background:f.color,padding:"14px 16px",color:"#fff",fontWeight:800,fontSize:18}}>${f.brand||"Markanız"}</div><div style=${{background:"#fff",color:"#222",padding:16}}><div style=${{fontSize:15}}>${f.slogan||"Sloganınız burada görünecek"}</div><div style=${{marginTop:12,display:"inline-block",background:f.color,color:"#fff",borderRadius:8,padding:"8px 14px",fontWeight:600}}>Hemen başla</div></div></div></div></div>`}
  ${step===2&&html`<div><h2 style=${{marginTop:0}}>Yapay zekâ eklentileri</h2><div class="grid" style=${{gridTemplateColumns:"repeat(auto-fill,minmax(240px,1fr))"}}>${AI_ADDONS.map(a=>{const on=f.ai.includes(a.id);return html`<div class="box" style=${{margin:0,cursor:"pointer",borderColor:on?"var(--acc)":"var(--line)",background:on?"#242423":"var(--card)"}} onClick=${()=>u("ai",on?f.ai.filter(x=>x!==a.id):[...f.ai,a.id])}><b>${on?"☑":"☐"} ${symbolIcon(a.ic)} ${a.name}</b><div style=${{color:"var(--mut)",fontSize:12.5,margin:"4px 0"}}>${a.desc}</div><b style=${{fontSize:13}}>${tl(P.ai*a.mult)}/ay</b></div>`})}</div>
    <h2>Ek istekler</h2><textarea aria-label="Ek geliştirme notları" class="in" style=${{width:"100%",minHeight:70}} placeholder="ör. SMS hatırlatma, Instagram bağlantısı, çoklu şube…" value=${f.note} onInput=${e=>u("note",e.target.value)}></textarea>
    <label style=${{display:"flex",gap:8,alignItems:"center",marginTop:12}}><input type="checkbox" checked=${f.bakim} onChange=${e=>u("bakim",e.target.checked)}/> Bakım ve güncelleme hizmeti (${tl(P.bakim)}/ay) — güvenlik yamaları, yedek, küçük değişiklikler</label></div>`}
  ${step===3&&html`<div><h2 style=${{marginTop:0}}>Alan adı</h2><div style=${{display:"flex",gap:8,flexWrap:"wrap"}}><input aria-label="Alan adı" class="in" style=${{flex:1,minWidth:200}} placeholder="ör. salonelif.com" value=${f.domain} onInput=${e=>u("domain",e.target.value.toLowerCase().replace(/\s/g,""))}/>
     <a class="btn g" target="_blank" href=${S.hostingerRef||"https://www.hostinger.com/domain-name-search"}>Hostinger'da müsaitliği sorgula ↗</a></div>
    <div class="chips" style=${{marginTop:8}}>${f.brand&&[".com",".com.tr",".net",".app"].map(t=>{const base=f.brand.toLowerCase().replace(/ı/g,"i").replace(/ğ/g,"g").replace(/ü/g,"u").replace(/ş/g,"s").replace(/ö/g,"o").replace(/ç/g,"c").replace(/[^a-z0-9]/g,"");return html`<span class="chip" onClick=${()=>u("domain",base+t)}>${base+t}</span>`})}</div>
    <p style=${{color:"var(--mut)",fontSize:12}}>.com.tr alan adları için şirket/şahıs belgesi istenebilir. Alan adı ücreti uzantıya göre değişir, teklifte ayrıca belirtilir.</p>
    <h2>Barındırma (sunucu)</h2><div class="grid" style=${{gridTemplateColumns:"repeat(auto-fill,minmax(260px,1fr))"}}>
     <${Opt} k="hosting" v="biz" t=${"🌐 Biz yönetelim · "+tl(P.hosting)+"/ay"} d="Hostinger altyapısında kurulum, SSL, yedekleme ve izleme bizden. Hiçbir şeyle uğraşmazsınız."/>
     <${Opt} k="hosting" v="kendi" t="🔑 Kendi Hostinger hesabım" d="Hesap sizin adınıza açılır, kurulumu biz yaparız. Barındırma ücretini doğrudan Hostinger'a ödersiniz."/></div></div>`}
  ${step===4&&html`<div><h2 style=${{marginTop:0}}>Mobil uygulama</h2><div class="grid" style=${{gridTemplateColumns:"repeat(auto-fill,minmax(220px,1fr))"}}>
     <${Opt} k="mobile" v="yok" t="🌐 Sadece web" d="Telefonda tarayıcıdan açılır, ana ekrana eklenebilir. Ek ücret yok."/>
     <${Opt} k="mobile" v="android" t=${"🤖 Web + Android · +"+tl(P.mobil)} d="Google Play'de yayın. Google hesabı (25 $, tek sefer) sizin adınıza açılır."/>
     <${Opt} k="mobile" v="ikisi" t=${"📱 Web + Android + iOS · +"+tl(P.mobil)} d="App Store ve Google Play. Apple hesabı (99 $/yıl) sizin adınıza açılır."/></div>
    ${f.mobile!=="yok"&&html`<div class="box" style=${{marginTop:12}}><label style=${{display:"flex",gap:8,alignItems:"center"}}><input type="checkbox" checked=${f.paid} onChange=${e=>u("paid",e.target.checked)}/> Uygulamamı mağazada ücretli (indirme başına) satmak istiyorum</label>
     ${f.paid&&html`<div style=${{display:"flex",gap:10,alignItems:"center",marginTop:10,flexWrap:"wrap"}}>İndirme fiyatı <input aria-label="Proje fiyatı" class="in" type="number" min="0" style=${{width:110}} value=${f.price} onInput=${e=>u("price",e.target.value)}/> ₺ → mağaza komisyonu (%15) sonrası size kalan: <b>${tl((+f.price||0)*0.85)}</b> / indirme</div>`}
     <p style=${{color:"var(--mut)",fontSize:12,lineHeight:1.6}}>Apple ve Google, kopya/şablon uygulamaları reddedebilir. Uygulamanın işletmenize özgü içerik ve işlevle hazırlanması ve sizin geliştirici hesabınızdan gönderilmesi gerekir. Bu hazırlığı biz yapıyoruz.</p></div>`}</div>`}
  ${step===5&&html`<div style=${{display:"grid",gridTemplateColumns:"minmax(0,1fr) minmax(0,1fr)",gap:18}}>
    <div><h2 style=${{marginTop:0}}>İletişim bilgileriniz</h2>
     <label>Ad soyad *<input class="in" style=${{width:"100%",margin:"4px 0 10px"}} value=${f.name} onInput=${e=>u("name",e.target.value)}/></label>
     <label>Telefon<input class="in" style=${{width:"100%",margin:"4px 0 10px"}} value=${f.phone} onInput=${e=>u("phone",e.target.value)} placeholder="05xx xxx xx xx"/></label>
     <label>E-posta<input class="in" style=${{width:"100%",margin:"4px 0 10px"}} value=${f.email} onInput=${e=>u("email",e.target.value)}/></label>
     <p style=${{color:"var(--mut)",fontSize:12}}>* Telefon veya e-postadan en az biri gerekli. Bilgileriniz sadece teklif için kullanılır.</p></div>
    <div><h2 style=${{marginTop:0}}>Teklif özeti</h2><table><tbody>
     <tr><td>${symbolIcon(TIERS[f.tier].ic)} ${TIERS[f.tier].name}${repo?" — "+repo.name:""}</td><td>${tl(P[f.tier])}</td></tr>
     ${f.mobile!=="yok"&&html`<tr><td><${Icon} n="phone" s=${16}/> Mobil (${f.mobile==="ikisi"?"Android + iOS":"Android"})</td><td>${tl(P.mobil)}</td></tr>`}
     <tr><td><b>Tek seferlik toplam</b></td><td><b>${tl(total)}</b></td></tr>
     ${f.hosting==="biz"&&html`<tr><td><${Icon} n="globe" s=${16}/> Barındırma</td><td>${tl(P.hosting)}/ay</td></tr>`}
     ${f.bakim&&html`<tr><td><${Icon} n="wrench" s=${16}/> Bakım</td><td>${tl(P.bakim)}/ay</td></tr>`}
     ${f.ai.map(id=>{const a=AI_ADDONS.find(x=>x.id===id);return html`<tr><td>${symbolIcon(a.ic)} ${a.name}</td><td>${tl(P.ai*a.mult)}/ay</td></tr>`})}
     <tr><td><b>Aylık toplam</b></td><td><b>${tl(monthly)}</b></td></tr></tbody></table>
     <p style=${{color:"var(--mut)",fontSize:12,lineHeight:1.6}}>Fiyatlara KDV, alan adı ve mağaza hesap ücretleri dahil değildir. Kesin teklif, ihtiyaç görüşmesinden sonra gönderilir.</p></div></div>`}
  <div style=${{display:"flex",gap:8,marginTop:18}}>${step>0&&html`<button class="btn g" onClick=${()=>setStep(step-1)}>← Geri</button>`}<span style=${{flex:1}}></span>
   ${step<5?html`<button class="btn" disabled=${!can[step]()} onClick=${()=>setStep(step+1)}>Devam →</button>`:html`<button class="btn" disabled=${!can[5]()||sending} onClick=${submit}>${sending?"Gönderiliyor…":iconLabel("📨 Teklif talebini gönder")}</button>`}</div>
  </div></div>`;
}
function orderText(o){return `Gitmapsite teklif talebi ${o.id}
Müşteri: ${o.name} | ${o.phone||""} ${o.email||""}
Uygulama: ${o.repo?o.repo.full_name+" ("+o.repo.html_url+")":"Hazır uygulama seçilmedi"}
İstek: ${o.idea}
Marka: ${o.brand} | Sektör: ${o.sector||"-"} | Renk: ${o.color}
Paket: ${(TIERS[o.tier]?.name||"Belirtilmedi")} | Mobil: ${o.mobile}${o.paid?" (ücretli: "+o.price+" ₺)":""}
Alan adı: ${o.domain||"-"} | Barındırma: ${o.hosting==="biz"?"Biz yönetelim":"Kendi Hostinger hesabı"}
AI: ${o.ai.length?o.ai.map(id=>(AI_ADDONS.find(a=>a.id===id)?.name||id)).join(", "):"-"} | Bakım: ${o.bakim?"Evet":"Hayır"}
Not: ${o.note||"-"}
Tek sefer: ${tl(o.total)} | Aylık: ${tl(o.monthly)}`}

function MyOrders({orders,toast}){
 return html`<div><h1>Taleplerim</h1><p class="sub">Gönderdiğiniz uygulama taleplerinin durumu.</p>${API_ON&&html`<${OrderLookup} toast=${toast}/>`}
  ${!orders.length?html`<div class="empty">Henüz talep yok. <a href="#olustur">Uygulamanızı oluşturun →</a></div>`:orders.map(o=>{const i=ORDER_ST.indexOf(o.status);return html`<div class="box"><div style=${{display:"flex",gap:10,alignItems:"center",flexWrap:"wrap"}}><b>${o.brand}</b><span class="tag">${o.id}</span><span style=${{color:"var(--mut)",fontSize:12}}>${new Date(o.created).toLocaleDateString("tr-TR")}</span><span style=${{flex:1}}></span><b>${tl(o.total)}</b></div>
   <div style=${{display:"flex",gap:4,margin:"12px 0 6px"}}>${ORDER_ST.map((s,j)=>html`<div title=${s} style=${{flex:1,height:6,borderRadius:3,background:j<=i?"var(--acc)":"#272725"}}></div>`)}</div>
   <div style=${{fontSize:13}}>Durum: <b>${o.status}</b>${o.live?html` · <a href=${o.live} target="_blank">${o.live}</a>`:""}</div></div>`})}</div>`;
}

function useRemoteData(path,scope="",keepData=false){
 const [revision,setRevision]=useState(0),[state,setState]=useState(null);
 const resource=path?scope+"|"+path:null;
 const key=resource?resource+"|"+revision:null;
 useEffect(()=>{
  if(!key)return;
  let current=true;
  api("GET",path).then(data=>{if(current)setState({key,resource,data})}).catch(e=>{if(current)setState({key,resource,error:e.message})});
  return ()=>{current=false};
 },[key]);
 const pending=!!key&&state?.key!==key;
 const retained=keepData&&pending&&state?.resource===resource?state.data:undefined;
 return {...(key&&!pending?state:{data:retained}),pending,refresh:()=>setRevision(i=>i+1)};
}
function LoadState({request}){
 return request.error?html`<div class="box" role="alert">${request.error} <button class="btn g s" onClick=${request.refresh}>Tekrar dene</button></div>`:html`<p role="status">Yükleniyor…</p>`;
}
// ---------- v6.3 Core agent: sistemi denetleyen, güvenli işleri yapan, riskli işleri onaya sunan ve kararlarından öğrenen yönetici ajanı ----------
const CORE_LV={yuksek:["Yüksek","var(--bad)"],orta:["Orta","var(--warn)"],bilgi:["Bilgi","var(--sys2)"]};
const CORE_RISK={safe:"Güvenli · kendim yapabilirim",approval:"Onayınla yaparım",link:"Senin kararın · sayfayı açarım"};
const CORE_ST={otomatik:"Otomatik yapıldı",uygulandi:"Uygulandı",inceleniyor:"Sayfası açıldı",cozuldu:"Çözüldü",ertelendi:"Ertelendi",yanlis_alarm:"Yanlış alarm",kendiliginden:"Kendiliğinden düzeldi"};
const CORE_LOG={not:"pen",yetki:"key",yetki_red:"lock",yetki_istek:"key",gelistirme:"hammer",tarama:"search",bulgu:"alert",otomatik:"bolt",karar:"check",ogrenme:"brain",kapandi:"check",ayar:"cog",hata:"alert"};
const coreAgo=s=>{if(!s)return "henüz yok";const d=(Date.now()-new Date(String(s).replace(" ","T")+"Z").getTime())/60000;return d<1?"az önce":d<60?Math.round(d)+" dk önce":d<1440?Math.round(d/60)+" sa önce":Math.round(d/1440)+" gün önce"};
// v6.6: anayasa dosyalarını (CLAUDE.md) sade biçimde gösterir: başlık, madde, numaralı madde, **kalın**, `kod`
const mdEsc=t=>String(t).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
const mdInline=t=>mdEsc(t).replace(/\*\*([^*]+)\*\*/g,"<b>$1</b>").replace(/`([^`]+)`/g,"<code>$1</code>");
function mdLite(src){const out=[];let list=null;const flush=()=>{if(list){out.push(`<${list.t}>${list.items.map(i=>`<li>${mdInline(i)}</li>`).join("")}</${list.t}>`);list=null}};
 for(const line of String(src).split("\n")){let m;
  if((m=line.match(/^(#{1,3}) (.*)/))){flush();const n=Math.min(4,m[1].length+1);out.push(`<h${n}>${mdInline(m[2])}</h${n}>`)}
  else if((m=line.match(/^\s*[-*] (.*)/))){if(!list||list.t!=="ul"){flush();list={t:"ul",items:[]}}list.items.push(m[1])}
  else if((m=line.match(/^\s*\d+\. (.*)/))){if(!list||list.t!=="ol"){flush();list={t:"ol",items:[]}}list.items.push(m[1])}
  else if(line.trim()){flush();out.push(`<p>${mdInline(line)}</p>`)} else flush()}
 flush();return out.join("")}
function CoreRules(){const r=useRemoteData("/api/admin/core/ilkeler","ilkeler");const [i,setI]=useState(0);
 if(!r.data)return html`<${LoadState} request=${r}/>`;const f=r.data.files[i]||r.data.files[0];
 return html`<div class="box core-rules core-doc"><p class="sub">Gitmapp'in amaç, güvenlik ve çalışma kuralları. Renk, ikon, düğme, çerçeve ve gölge seçimleri değiştirilebilir; son tasarım isteğin önce gelir. Bir görsel kararı kalıcı yapmak istediğinde kapsamını belirterek “anayasaya ekle” diyebilirsin. Kod Ajanı kapsamı belirtilmiş bir kural değişikliği hazırlar; normal test ve yayın süreci uygulanır.</p>
  <div class="seg" role="tablist">${r.data.files.map((x,k)=>html`<button key=${x.path} role="tab" aria-selected=${k===i} class=${k===i?"on":""} onClick=${()=>setI(k)}>${x.path==="CLAUDE.md"?"Anayasa":x.path.startsWith("server")?"Sunucu":"Tasarım"}</button>`)}</div>
  <article class="core-md" dangerouslySetInnerHTML=${{__html:mdLite(f.text)}}></article><small class="core-src">Kaynak: ${f.path}</small></div>`}
function CoreAgent({go,toast}){
 const req=useRemoteData("/api/admin/core","core");const [own,setOwn]=useState(null);const [busy,setBusy]=useState("");const [tab,setTab]=useState("acik");const [notes,setNotes]=useState({});
 const d=own||req.data;
 const run=async(k,fn)=>{setBusy(k);try{const j=await fn();setOwn(j.state||j);return j}catch(e){toast&&toast(e.message)}finally{setBusy("")}};
 const decide=(f,decision)=>run("f"+f.id+decision,async()=>{const j=await api("POST","/api/admin/core/findings/"+f.id+"/decide",{decision,note:notes[f.id]||""});setNotes(n=>({...n,[f.id]:""}));if(j.result)toast&&toast(j.result);if(j.go)go(j.go);return j});
 if(!d)return html`<section class="core" aria-label="Core agent"><${LoadState} request=${req}/></section>`;
 const tabs=[["acik","Yapılacaklar",d.counts.open],["izle","Neye bakıyor"],["ogren","Öğrendiklerim"],["kayit","Karar kaydı"],["kapali","Kapananlar"],["ilkeler","İlkeler"]];
 return html`<section class="core" aria-labelledby="core-h">
  <div class="core-head box"><div class="core-id"><span class="core-orb" aria-hidden="true"><${Icon} n="bolt" s=${18}/></span><div><h2 id="core-h">Core agent</h2>
   <p>Son tarama ${coreAgo(d.settings.lastScan)} · ${d.settings.intervalMin} dakikada bir tarar. Para, kullanıcı ve yayın işlerini yalnız senin onayınla yapar.</p>
   ${d.counts.rules&&html`<p class="core-sum"><button class="core-link" onClick=${()=>setTab("izle")}>${d.counts.rules} alanı izliyorum</button> · <span class="core-okt">${d.counts.healthy} sorunsuz</span>${d.counts.rules-d.counts.healthy>0?html` · <span>${d.counts.rules-d.counts.healthy} alan dikkat istiyor</span>`:""}</p>`}</div></div>
   <div class="core-ctl"><label class="core-auto"><input type="checkbox" checked=${d.settings.auto} disabled=${!!busy} onChange=${e=>run("auto",()=>api("PUT","/api/admin/core/settings",{auto:e.target.checked}))}/> Güvenli işleri kendim yapayım</label>
   <button class="btn s" disabled=${!!busy} onClick=${()=>run("scan",()=>api("POST","/api/admin/core/scan"))}>${busy==="scan"?"Taranıyor…":"Şimdi tara"}</button></div></div>
  <div class="core-stats">${[["Açık bulgu",d.counts.open],["Yüksek öncelik",d.counts.high],["7 günde otomatik iş",d.counts.auto7],["7 günde senin kararın",d.counts.decided7]].map(([l,v])=>html`<div class="st" key=${l}><b>${v}</b><span>${l}</span></div>`)}</div>
  <div class="seg core-tabs" role="tablist">${tabs.map(([k,l,n])=>html`<button key=${k} role="tab" aria-selected=${tab===k} class=${tab===k?"on":""} onClick=${()=>setTab(k)}>${l}${n?html` <b class="core-n">${n}</b>`:""}</button>`)}</div>
  ${tab==="acik"&&(d.open.length?html`<div class="core-list">${d.open.map(f=>{const [lv,col]=CORE_LV[f.level]||CORE_LV.orta;return html`<article class="box core-f" key=${f.id}>
    <div class="core-fh"><span class="core-dot" style=${{background:col}} aria-hidden="true"></span><b>${f.title}</b></div>
    <div class="core-meta"><span>${lv} öncelik</span><span>${f.ruleName}</span><span class="tag">${CORE_RISK[f.risk]||CORE_RISK.link}</span><span title=${"Ajan her taramada bu sorunu yeniden kontrol eder; "+f.seen+" taramada hâlâ vardı"}>${coreAgo(f.created)} açıldı${f.seen>1?" · "+f.seen+" taramada hâlâ var":""}</span></div>
    ${f.detail&&f.detail!==f.title&&html`<p>${f.detail}</p>`}
    ${f.refs&&html`<p class="core-refs">Etkilenen kayıtlar (${f.refs.n}): ${f.refs.sample.map(x=>html`<code key=${x}>${x}</code>`)}${f.refs.n>f.refs.sample.length?" +"+(f.refs.n-f.refs.sample.length):""}</p>`}
    ${f.why&&html`<details class="core-why"><summary>Neden görüyorum?</summary><p><b>${f.area}</b> · ${f.why}</p><p>Baktığı yer: ${f.source}. Sorun ortadan kalkınca bu kart bir sonraki taramada kendiliğinden kapanır.</p></details>`}
    ${f.lesson&&html`<p class="core-lesson"><${Icon} n="brain" s=${14}/> Önceki notun: “${f.lesson.text}”</p>`}
    <input class="in core-note" aria-label="Karar notu" placeholder="Not (isteğe bağlı): neden? Ajan bundan öğrenir" value=${notes[f.id]||""} onInput=${e=>setNotes(n=>({...n,[f.id]:e.target.value}))}/>
    <div class="core-acts">${f.action&&html`<button class="btn s" disabled=${!!busy} onClick=${()=>decide(f,"apply")}>${f.action.label||"Uygula"}</button>`}
     <button class="btn g s" disabled=${!!busy} onClick=${()=>decide(f,"done")}>Çözüldü</button>
     <button class="btn g s" disabled=${!!busy} onClick=${()=>decide(f,"dismiss")}>Şimdi değil</button>
     <button class="btn g s" disabled=${!!busy} onClick=${()=>decide(f,"false_alarm")}>Yanlış alarm</button></div></article>`})}</div>`
   :html`<div class="empty">Her şey yolunda. Yeni bir sorun görürsem burada olacak.</div>`)}
  ${tab==="izle"&&html`<div class="box core-watch"><p class="sub">Her ${d.settings.intervalMin} dakikada bu alanları kontrol ederim. Yeşil: sorun yok. Kırmızı: Yapılacaklar'da kartı var. Gri: susturuldu.</p>
   ${[...new Set(d.rules.map(r=>r.area))].map(a=>html`<div class="core-area" key=${a}><h3>${a}</h3>${d.rules.filter(r=>r.area===a).map(r=>{const k=r.muted?"off":r.checkError?"err":r.open?"bad":"ok";return html`<div class=${"core-w-row "+k} key=${r.id}>
    <span class="core-st" aria-hidden="true"></span><div class="core-w-b"><b>${r.name}</b><span>${r.watch}</span><small>Kaynak: ${r.source} · Son kontrol: ${coreAgo(r.lastCheck)} · ${CORE_RISK[r.risk]||CORE_RISK.link}</small></div>
    <span class="core-w-s">${r.muted?"Susturuldu":r.checkError?"Kontrol edilemedi":r.open?html`<button class="btn g s" onClick=${()=>setTab("acik")}>${r.open} bulgu</button>`:"Sorun yok"}</span></div>`})}</div>`)}</div>`}
  ${tab==="ogren"&&html`<div class="box core-rules"><p class="sub">Kararların her kuralın önceliğini değiştirir: uygulamak artırır, “şimdi değil” ve “yanlış alarm” azaltır. Üç kez yanlış alarm alan kural susturulur.</p>
   <div class="adm-table"><table><thead><tr><th>Kural</th><th>Öncelik</th><th>Uygulandı</th><th>Ertelendi</th><th>Yanlış alarm</th><th>Durum</th></tr></thead><tbody>
   ${d.rules.map(r=>html`<tr key=${r.id}><td>${r.name}</td><td><span class="core-w" aria-label=${"Öncelik "+r.weight+" / 3"}><i style=${{width:(r.weight/3*100)+"%"}}></i></span> ${r.weight}</td><td>${r.applied+r.done}</td><td>${r.dismissed}</td><td>${r.falseAlarms}</td>
    <td>${r.muted?html`<button class="btn g s" disabled=${!!busy} onClick=${()=>run("r"+r.id,()=>api("PUT","/api/admin/core/rules/"+r.id,{muted:false}))}>Susturuldu · aç</button>`:r.risk==="safe"?html`<label class="core-auto"><input type="checkbox" checked=${r.auto} disabled=${!!busy} onChange=${e=>run("r"+r.id,()=>api("PUT","/api/admin/core/rules/"+r.id,{auto:e.target.checked}))}/> Otomatik</label>`:"Açık"}</td></tr>`)}</tbody></table></div>
   <h3>Derslerim</h3>${d.lessons.length?html`<ul class="core-lessons">${d.lessons.map(l=>html`<li key=${l.id}>“${l.text}” <small>${coreAgo(l.created)}</small></li>`)}</ul>`:html`<p class="sub">Bir bulguya karar verirken not yazarsan burada ders olarak saklarım.</p>`}</div>`}
  ${tab==="kayit"&&html`<ol class="box core-log">${d.log.map(l=>html`<li key=${l.id}><${Icon} n=${CORE_LOG[l.kind]||"dot"} s=${14}/><span>${l.text}</span><small>${coreAgo(l.created)}</small></li>`)}</ol>`}
  ${tab==="ilkeler"&&html`<${CoreRules}/>`}
  ${tab==="kapali"&&(d.recent.length?html`<ol class="box core-log">${d.recent.map(f=>html`<li key=${f.id}><${Icon} n="check" s=${14}/><span>${f.title}${f.note?html` · <i>${f.note}</i>`:""}</span><small>${CORE_ST[f.status]||f.status} · ${coreAgo(f.closed||f.updated)}</small></li>`)}</ol>`:html`<div class="empty">Henüz kapanan bulgu yok.</div>`)}
 </section>`;
}
function AdminHome({go,request,toast}){
 return html`<section><div class="fl-dhead" style=${{justifyContent:"space-between",marginBottom:"6px"}}><h1>Yönetim merkezi ${window.GitmappInfoHelp?.render?.("yonetim",{compact:true})}</h1><button type="button" class="btn s" onClick=${()=>go("yonetim-komuta","")}>Yönetim Komuta & EczaB2B Oti</button></div><p class="sub">Core agent sistemi senin yerine izler; siparişler, kullanıcılar ve projeler bir bakışta.</p>
 ${request.data?html`<div class="adm-stats">${[["pending","Bekleyen siparişler","siparisler","receipt"],["users","Kullanıcılar","kullanicilar","users"],["projects","Projeler","yonetim-projeler","folder"],["published","Yayındaki projeler","yonetim-projeler","globe"]].map(([k,label,page,icon])=>html`<button key=${k} class="box" onClick=${()=>go(page,k==="published"?"published":"")}><${Icon} n=${icon}/><strong>${request.data.stats[k]}</strong><span>${label}</span></button>`)}</div>`:html`<${LoadState} request=${request}/>`}<${CoreAgent} go=${p=>go(p,"")} toast=${toast}/><${AdminComplianceReports} toast=${toast}/></section>`;
}
// ---------- v6.14 Ajan filosu: Core agent'ın kurulu olduğu her sunucu tek merkezden izlenir ve yönetilir ----------
const FL_ENV={canli:"Canlı",test:"Test",musteri:"Müşteri sunucusu",yerel:"Bu kurulum",diger:"Diğer"};
const FL_CMD={bekliyor:["Bekliyor","var(--mut)"],gonderildi:["Ajana iletildi","var(--warn)"],tamam:["Tamam","var(--ok)"],hata:["Yapılamadı","var(--bad)"],iptal:["İptal","var(--mut)"]};
const FL_EVF=[["","Tümü"],["duzeltme","Düzeltmeler"],["bulgu","Bulgular"],["karar","Kararlar"],["merkez","Merkez komutları"],["tarama","Taramalar"],["hata","Hatalar"]];
const DEV_ST={acik:["Başlıyor","var(--mut)"],calisiyor:["Ajan çalışıyor","var(--warn)"],soru:["Senin yanıtını bekliyor","var(--warn)"],test:["Kontrol bekliyor","var(--warn)"],hazir:["Yayına hazır","var(--ok)"],sorun:["Tamamlanamadı","var(--bad)"],durduruldu:["Durduruldu","var(--mut)"],yayinlaniyor:["Yayınlanıyor","var(--warn)"],birlestirildi:["Birleştirildi","var(--mut)"],yayinda:["Yayında","var(--ok)"],yayin_hatasi:["Yayın başarısız","var(--bad)"],kapali:["Vazgeçildi","var(--mut)"]};
const DEV_FLAG={veritabani:"Veritabanı değişikliği",hassas:"Ödeme / fatura / yetki dosyası"};
const flDur=s=>{s=Math.max(0,Math.round(+s||0));const d=Math.floor(s/86400),h=Math.floor(s%86400/3600),m=Math.floor(s%3600/60);return d?d+" gün "+h+" sa":h?h+" sa "+m+" dk":m?m+" dk":s+" sn"};
function FleetShot({agent,shot,onOpen}){const [src,setSrc]=useState(null);useEffect(()=>{let on=true;api("GET","/api/admin/fleet/agents/"+agent+"/shots/"+shot.id).then(j=>on&&setSrc(j.src)).catch(()=>{});return()=>{on=false}},[agent,shot.id]);
 return html`<figure class="fl-shot"><button class="fl-shot-b" aria-label=${"Büyüt: "+shot.title} onClick=${()=>src&&onOpen({...shot,src})}>${src?html`<img src=${src} alt=${shot.title} loading="lazy"/>`:html`<span class="fl-shot-ph">Yükleniyor…</span>`}</button><figcaption><b>${shot.title}</b><small>${coreAgo(shot.created)} · ${Math.round(shot.bytes/1024)} KB</small></figcaption></figure>`}
const PERM_RISK=["Okuma","Düşük risk","Orta risk","Yüksek risk: canlıya etki","Kritik: veri ya da para"];
const PERM_KIND={yetki:"Yetki isteği",oturum:"Geliştirme isteği",yayin:"Yayın isteği"};
const PERM_ST={bekliyor:["Karar bekliyor","var(--warn)"],onaylandi:["Onaylandı","var(--ok)"],tamam:["Onaylandı ve yapıldı","var(--ok)"],reddedildi:["Reddedildi","var(--mut)"],hata:["Onaylandı ama yapılamadı","var(--bad)"]};
// v6.18: ajanın içinde çalıştığı uygulamanın canlı sayfası (çerçeve). Masaüstü/telefon genişliği, yol seçimi, yeni sekmede aç.
function FleetLive({base,path,onPath}){
 const [dev,setDev]=useState("desk");const [p,setP]=useState(path||"/");useEffect(()=>setP(path||"/"),[path]);
 if(!base)return html`<div class="empty">Canlı adres yok. Uygulama sekmesinden ekleyebilirsin.</div>`;
 const src=base.replace(/\/$/,"")+(p.startsWith("/")?p:"/"+p);
 return html`<div class="fl-live"><div class="fl-live-bar"><div class="seg mini" role="group" aria-label="Görünüm">${[["desk","Masaüstü"],["phone","Telefon"]].map(([k,l])=>html`<button key=${k} class=${dev===k?"on":""} aria-pressed=${dev===k} onClick=${()=>setDev(k)}>${l}</button>`)}</div>
  <input class="in" aria-label="Sayfa yolu" value=${p} onInput=${e=>setP(e.target.value)} onKeyDown=${e=>{if(e.key==="Enter"&&onPath)onPath(p)}}/><a class="btn g s" href=${src} target="_blank" rel="noopener">Yeni sekmede aç</a></div>
  <div class=${"fl-frame "+dev}><iframe key=${src} title="Uygulamanın canlı sayfası" src=${src} loading="lazy" sandbox="allow-scripts allow-same-origin allow-forms allow-popups" referrerpolicy="no-referrer"></iframe></div>
  <small class="fl-note">Çerçeve senin tarayıcında açılır; giriş isteyen sayfalarda uygulamanın giriş ekranını görürsün.</small></div>`}
// v6.18: ajan çalışmasının simülasyonu: aşamalar, adımlar, tekrar oynatma; merkezden yönlendirme, durdurma, yanıt ve not
const DEV_STAGES=[["istek","İstek"],["inceleme","İnceleme"],["degisiklik","Değişiklik"],["taslak","Taslak (PR)"],["test","Testler"],["hazir","Yayına hazır"],["yayin","Yayında"]];
function devStage(v){const ev=v?.current?.events||[];const has=k=>ev.some(e=>e.t==="step"&&e.kind===k);
 if(v?.status==="yayinda")return 6;if(["hazir","birlestirildi"].includes(v?.status))return 5;if(has("ci"))return 4;if(ev.some(e=>e.t==="pr"))return 3;if(has("write"))return 2;if(has("read"))return 1;return 0}
function FleetSession({agentId,sid,siteUrl,toast,back}){
 const [v,setV]=useState(null);const [err,setErr]=useState("");const [busy,setBusy]=useState("");const [note,setNote]=useState("");const [msg,setMsg]=useState("");const [picked,setPicked]=useState({});const [upto,setUpto]=useState(null);const [path,setPath]=useState(null);
 const base="/api/admin/fleet/agents/"+agentId+"/sessions/"+sid;
 const load=useCallback(()=>api("GET",base).then(j=>{setV(j);setErr("")}).catch(e=>setErr(e.message)),[base]);
 useEffect(()=>{setV(null);load()},[load]);
 useEffect(()=>{if(!v||!["acik","calisiyor","test","yayinlaniyor","soru"].includes(v.status))return;const t=setTimeout(load,2000);return()=>clearTimeout(t)},[v,load]);
 const steps=(v?.current?.events||[]).filter(e=>e.t==="step"||e.t==="say");
 useEffect(()=>{if(upto===null)return;if(upto>=steps.length){const t=setTimeout(()=>setUpto(null),800);return()=>clearTimeout(t)}const reduce=matchMedia("(prefers-reduced-motion: reduce)").matches;const t=setTimeout(()=>setUpto(u=>u===null?null:reduce?steps.length:u+1),reduce?0:450);return()=>clearTimeout(t)},[upto,steps.length]);
 const act=(k,fn,ok)=>{setBusy(k);fn().then(j=>{if(j)setV(j);if(ok)toast(ok)}).catch(e=>toast(e.message)).finally(()=>setBusy(""))};
 if(!v)return err?html`<div class="box" role="alert">${err} <button class="btn g s" onClick=${back}>Geri</button></div>`:html`<p role="status">Yükleniyor…</p>`;
 const cancelRequested=!!(v.cancelRequested||v.current?.cancelRequested);const [lbl,col]=cancelRequested?["Durdurma bekleniyor","var(--warn)"]:DEV_ST[v.status]||DEV_ST.acik;const stage=devStage(v);const shown=upto===null?steps:steps.slice(0,upto);const running=["acik","calisiyor","yayinlaniyor"].includes(v.status);const stoppable=["running","waiting"].includes(v.current?.status);const open=!["yayinlaniyor","birlestirildi","yayinda","kapali"].includes(v.status);
 return html`<section class="fl-sess" aria-labelledby="fl-sess-h">
  <div class="fl-dhead"><button class="btn g s" onClick=${back}><${Icon} n="chevLeft" s=${14}/> Geliştirmeler</button><h3 id="fl-sess-h" class="fl-h3" style=${{margin:0}}>${v.title}</h3><span class="tag" style=${{color:col}}>${lbl}</span>${v.pr&&html`<a class="fl-note" href=${v.pr.url} target="_blank" rel="noopener">PR #${v.pr.number}</a>`}</div>
  <ol class="fl-stages" aria-label="Aşamalar">${DEV_STAGES.map(([k,l],i)=>html`<li key=${k} class=${i<stage?"done":i===stage?"now":""} aria-current=${i===stage?"step":undefined}>${v.status==="birlestirildi"&&i===5?"Birleştirildi":l}</li>`)}</ol>
  ${v.status==="birlestirildi"&&html`<p class="fl-note" role="status">Değişiklik birleştirildi; canlı yayın doğrulanmadı.${v.deploy?" "+v.deploy:""}</p>`}
  <div class="fl-sess-grid">
   <div class="box fl-sim"><div class="fl-sim-h"><b>Ajanın çalışması</b><span class="fl-note">${steps.length} adım${v.page?" · sayfa "+v.page:""}</span><button class="btn g s" disabled=${!steps.length||upto!==null} onClick=${()=>setUpto(0)}>${upto!==null?"Oynatılıyor…":"Tekrar oynat"}</button></div>
    <ol class="fl-steps" aria-live="polite">${shown.map((e,i)=>html`<li key=${i} class=${"k-"+(e.kind||e.t)}><${Icon} n=${e.kind==="write"?"pen":e.kind==="read"?"search":e.kind==="ci"?"check":e.kind==="pr"?"branch":e.kind==="deploy"?"rocket":e.kind==="error"?"alert":"chat"} s=${13}/><span>${e.text}</span></li>`)}${running&&upto===null&&html`<li class="k-now"><span class="fl-pulse" aria-hidden="true"></span><span>${lbl}…</span></li>`}</ol>
    <${ConversationVerification} verification=${v.current?.result?.verification}/>
    ${v.files?.length>0&&html`<details class="core-why"><summary>${v.files.length} dosya değişti</summary><ul class="fl-files">${v.files.map(f=>html`<li key=${f.path}>${f.path}</li>`)}</ul></details>`}
    ${(v.flags||[]).length>0&&html`<p>${v.flags.map(f=>html`<span class="tag fl-tag-warn" key=${f}>${DEV_FLAG[f]||f}</span> `)}</p>`}
    ${v.usage?.runs>0&&html`<p class="fl-note">Model: ${v.usage.models.join(", ")||"—"} · ${numFmt(v.usage.tokens)} token · ${numFmt(v.usage.credits)} kredi · ${usdFmt(v.usage.usd)}</p>`}
    ${v.suggestions?.length>0&&html`<div class="pf-sugg"><b>Ajanın önerileri</b><ul>${v.suggestions.map((x,i)=>html`<li key=${i}>${x}</li>`)}</ul></div>`}</div>
   <div class="box"><b>Canlı sayfa</b><${FleetLive} base=${siteUrl} path=${path??(v.page||"/")} onPath=${setPath}/></div>
  </div>
  ${v.current?.questions&&html`<div class="box fl-req"><b>Ajan soruyor</b>${v.current.questions.map(q=>html`<div key=${q.question}><p>${q.question}</p><div class="core-acts">${q.options.map(o=>html`<button key=${o.label} class=${"btn s"+(picked[q.question]===o.label?"":" g")} aria-pressed=${picked[q.question]===o.label} title=${o.description||""} onClick=${()=>setPicked(p=>({...p,[q.question]:o.label}))}>${o.label}</button>`)}</div></div>`)}
   <button class="btn s" disabled=${!!busy||cancelRequested||v.current.questions.some(q=>!picked[q.question])} onClick=${()=>act("ans",()=>api("POST",base+"/answer",{answers:picked}),"Yanıt ajana iletildi")}>Yanıtla</button></div>`}
  <div class="fl-sess-grid">
   <div class="box fl-notes"><b>Notlar</b>${(v.notes||[]).length?html`<ol class="core-log">${v.notes.map(n=>html`<li key=${n.id}><${Icon} n=${n.author==="merkez"?"server":"user"} s=${14}/><span><b>${n.author==="merkez"?"Merkez"+(n.by?" · "+n.by:""):"Uygulama yöneticisi"}</b> ${n.text}</span><small>${coreAgo(n.created)}</small></li>`)}</ol>`:html`<p class="fl-note">Henüz not yok. Uygulamadaki yönetici ya da sen not bırakınca burada görünür; ajan bir sonraki adımında dikkate alır.</p>`}
    <div class="fl-form"><input class="in" aria-label="Not" placeholder="Not bırak (ör. mobilde tek satıra sığsın)" value=${note} onInput=${e=>setNote(e.target.value)}/><button class="btn g s" disabled=${!!busy||note.trim().length<2} onClick=${()=>act("note",()=>api("POST",base+"/note",{text:note}).then(j=>{setNote("");return j}),"Not eklendi")}>Not ekle</button></div></div>
   <div class="box fl-notes"><b>Müdahale et</b><p class="fl-note">Yönlendirmen aynı taslakta yeni bir istek olarak ajana gider. Yayın yine yalnız uygulamadaki istek ve senin onayınla olur.</p>
    ${stoppable&&html`<button class="btn g s" disabled=${!!busy||cancelRequested} onClick=${()=>act("stop",()=>api("POST",base+"/stop"),"Durdurma isteği gönderildi. Son durum bekleniyor.")}>${cancelRequested?"Durdurma bekleniyor":"Ajanı durdur"}</button>`}
    ${v.status==="test"&&v.pr?.sha&&html`<button type="button" class="btn g s" disabled=${!!busy||cancelRequested} onClick=${()=>act("recheck",()=>api("POST",base+"/recheck",{expectedSha:v.pr.sha}),"Kontroller yenilendi")}>${busy==="recheck"?"Kontroller yenileniyor…":"Kontrolleri yenile"}</button>`}
    ${open&&!running&&html`<textarea class="in" rows="3" aria-label="Ajanı yönlendir" placeholder="Ör. Arama kutusu listenin üstünde olsun" value=${msg} onInput=${e=>setMsg(e.target.value)}></textarea><button class="btn s" disabled=${!!busy||msg.trim().length<8||v.status==="soru"} onClick=${()=>act("msg",()=>api("POST",base+"/message",{text:msg}).then(j=>{setMsg("");return j}),"Yönlendirme ajana iletildi")}>Yönlendir</button>`}
    ${!open&&html`<p class="fl-note">Bu geliştirme ${lbl.toLowerCase()}; yeni istek için uygulamada yeni geliştirme başlatılır.</p>`}</div>
  </div>
 </section>`}
function FleetPerms({id,perms,setOwn,toast}){
 const [busy,setBusy]=useState("");const [notes,setNotes]=useState({});const [days,setDays]=useState({});
 const go=(k,fn)=>{setBusy(k);fn().then(j=>setOwn(j)).catch(e=>toast(e.message)).finally(()=>setBusy(""))};
 const grant=(cap,mode,extra={})=>go("g"+cap,()=>api("PUT","/api/admin/fleet/agents/"+id+"/grants/"+cap,{mode,limit:perms.grants[cap].limit,days:days[cap]||0,...extra}));
 const decide=(r,approve)=>go("r"+r.id,()=>api("POST","/api/admin/fleet/requests/"+r.id+"/decide",{approve,note:notes[r.id]||""}).then(j=>{toast(approve?"Onaylandı":"Reddedildi");return j}));
 const open=perms.requests.filter(r=>r.status==="bekliyor"),past=perms.requests.filter(r=>r.status!=="bekliyor");
 const groups=[...new Set(Object.values(perms.caps).map(c=>c.group))];
 return html`<div class="fl-perms">
  <div class="box"><p class="sub">Bu proje (uygulama ya da site) bir işi yapmadan önce buradan yetki almış olmalı. Tanımlanmamış ya da süresi dolmuş yetki kapalıdır. Ajan kendi yetkisini değiştiremez, yalnız isteyebilir. Verilen, istenen, kullanılan ve reddedilen her yetki Olaylar'a yazılır.</p>
   <div class="fl-prof">${Object.entries(perms.profiles).map(([k,p])=>html`<button key=${k} class="btn g s" disabled=${!!busy} title=${p.desc} onClick=${()=>{if(confirm(p.name+" profili uygulansın mı? "+p.desc+" Mevcut yetkiler bununla değişir."))go("p"+k,()=>api("POST","/api/admin/fleet/agents/"+id+"/profile",{profile:k}))}}>${p.name}</button>`)}</div></div>
  ${open.length>0&&html`<div class="box fl-req"><h3 class="fl-h3">Karar bekleyen istekler (${open.length})</h3>${open.map(r=>html`<div class="fl-req-row" key=${r.id}>
   <div><b>${PERM_KIND[r.kind]||r.kind}</b> · ${r.capName}<p>${r.reason||"Gerekçe yazılmadı"}</p>${r.payload?.flags?.length>0&&html`<p>${r.payload.flags.map(f=>html`<span class="tag" key=${f}>${DEV_FLAG[f]||f}</span> `)}</p>`}${r.payload?.pr&&html`<p><a href=${r.payload.pr.url} target="_blank" rel="noopener">PR #${r.payload.pr.number}’ı incele</a></p>`}<small>${coreAgo(r.created)}</small></div>
   <input class="in" aria-label="Karar notu" placeholder="Not (isteğe bağlı)" value=${notes[r.id]||""} onInput=${e=>setNotes(n=>({...n,[r.id]:e.target.value}))}/>
   <div class="core-acts"><button class="btn s" disabled=${!!busy} onClick=${()=>decide(r,true)}>Onayla</button><button class="btn g s" disabled=${!!busy} onClick=${()=>decide(r,false)}>Reddet</button></div></div>`)}</div>`}
  ${groups.map(g=>html`<div class="box core-watch" key=${g}><div class="core-area"><h3>${g}</h3>${Object.entries(perms.caps).filter(([,c])=>c.group===g).map(([cap,c])=>{const gr=perms.grants[cap];return html`<div class=${"core-w-row "+(gr.mode==="on"?"ok":gr.mode==="ask"?"err":"off")} key=${cap}>
    <span class="core-st" aria-hidden="true"></span><div class="core-w-b"><b>${c.name}</b><span>${c.desc}</span><small>${PERM_RISK[c.risk]}${gr.limit?" · bugün "+gr.usedToday+"/"+gr.limit:""}${gr.expires?" · bitiş: "+new Date(gr.expires.replace(" ","T")+"Z").toLocaleDateString("tr-TR"):""}${gr.by?" · "+gr.by:""}</small></div>
    <div class="fl-perm-ctl"><select class="in" aria-label=${c.name+" kipi"} disabled=${!!busy} value=${gr.mode} onChange=${e=>grant(cap,e.target.value)}>${c.modes.map(m=>html`<option key=${m} value=${m}>${perms.modes[m]}</option>`)}</select>
     ${c.modes.length>1&&html`<select class="in" aria-label=${c.name+" süresi"} value=${days[cap]||0} onChange=${e=>{const v=+e.target.value;setDays(d=>({...d,[cap]:v}));if(gr.mode!=="off")grant(cap,gr.mode,{days:v})}}><option value="0">Süresiz</option><option value="1">1 gün</option><option value="7">7 gün</option><option value="30">30 gün</option></select>`}
     ${c.limit&&gr.mode!=="off"&&html`<input class="in fl-lim" type="number" min="1" max="1000" aria-label=${c.name+" günlük sınır"} title="Günlük sınır" value=${gr.limit||""} placeholder="Sınır" onChange=${e=>grant(cap,gr.mode,{limit:+e.target.value||null})}/>`}</div></div>`})}</div></div>`)}
  ${past.length>0&&html`<details class="box core-why"><summary>Geçmiş istekler (${past.length})</summary><ol class="core-log">${past.map(r=>{const [l,col]=PERM_ST[r.status]||PERM_ST.bekliyor;return html`<li key=${r.id}><span class="fl-dot" style=${{background:col}} aria-hidden="true"></span><span>${PERM_KIND[r.kind]||r.kind}: ${r.reason||r.capName}${r.note?html` · <i>${r.note}</i>`:""}${r.result?html`<br/><small>${r.result}</small>`:""}</span><small style=${{color:col}}>${l}${r.by?" · "+r.by:""}</small></li>`})}</ol></details>`}
 </div>`}
function FleetDetail({id,toast,back,reload}){
 const [kind,setKind]=useState("");const [tab,setTab]=useState("ozet");const r=useRemoteData("/api/admin/fleet/agents/"+id+(kind?"?kind="+kind:""),"filo-"+id,true);const [own,setOwn]=useState(null);const [busy,setBusy]=useState("");const [big,setBig]=useState(null);const [code,setCode]=useState(null);const [sess,setSess]=useState(null);const [siteIn,setSiteIn]=useState(null);
 useEffect(()=>{setOwn(null)},[r.data]);useEffect(()=>{const t=setInterval(()=>r.refresh(),10000);return()=>clearInterval(t)},[id,kind]);
 useEffect(()=>{if(!big)return;const k=e=>{if(e.key==="Escape")setBig(null)};addEventListener("keydown",k);return()=>removeEventListener("keydown",k)},[big]);
 const put=j=>{setOwn(j);r.refresh()}; // değişiklikten sonra uçuştaki eski okuma iptal olur, taze veri gelir
 const d=own||r.data;if(!d)return html`<${LoadState} request=${r}/>`;const a=d.agent;const app=a.app||{};
 const cmd=(op,args)=>{setBusy(op+(args?.finding||args?.rule||""));api("POST","/api/admin/fleet/agents/"+id+"/cmd",{op,args}).then(j=>{put(j);toast(a.local?"Komut uygulandı":"Komut sıraya alındı; ajanın bir sonraki sinyalinde uygulanır");reload()}).catch(e=>toast(e.message)).finally(()=>setBusy(""))};
 const danger=(path,msg)=>{if(!confirm(msg))return;api("POST","/api/admin/fleet/agents/"+id+"/"+path).then(j=>{if(j.code)setCode(j);else{toast("Bağlantı iptal edildi");reload();back()}}).catch(e=>toast(e.message))};
 const rotateKey=()=>danger("rotate","Yeni ajan filosu anahtarı (gfa_…) üretilecek; eski anahtar hemen geçersiz olur. Devam edilsin mi?");
 const tabs=[["ozet","Özet"],["uygulama","Uygulama"],["olay","Olaylar"],["ekran","Ekran görüntüleri",a.shots],["kural","Kurallar"],["komut","Komutlar",a.pending],["gelistir","Geliştirme",d.dev?.sessions?.filter(x=>!["birlestirildi","yayinda","kapali"].includes(x.status)).length],["yetki","Yetkiler",a.requests]];
 const setDev=pid=>{setBusy("dev");api("PUT","/api/admin/fleet/agents/"+id,{devProject:pid}).then(j=>{put(j);toast(pid?"Geliştirme modu açıldı":"Geliştirme modu kapatıldı")}).catch(e=>toast(e.message)).finally(()=>setBusy(""))};
 const info=[["Sunucu",a.host||"—"],["Ortam",FL_ENV[a.env]||a.env],["Sürüm",a.version?"v"+a.version:"—"],["İlk bağlantı",a.firstSeen?coreAgo(a.firstSeen):"henüz yok"],["Son sinyal",a.lastSeen?coreAgo(a.lastSeen):"henüz yok"],["Bu açılıştan beri",a.uptime?flDur(a.uptime):"—"],["Toplam çevrimiçi",flDur(a.onlineS)],["Sinyal aralığı",a.interval?flDur(a.interval):"—"],["Tarama",a.scanMin?a.scanMin+" dakikada bir":"—"],["Son tarama",coreAgo(a.lastScan)],["Güvenli işler",a.auto?"Otomatik":"Onayınla"],["7 günde",a.fixes7+" düzeltme · "+a.events7+" olay"]];
 return html`<section class="fl-detail" aria-labelledby="fl-dh">
  <div class="fl-dhead"><button class="btn g s" onClick=${back}><${Icon} n="chevLeft" s=${14}/> Filo</button><span class=${"fl-dot "+(a.revoked||!a.lastSeen?"off":a.online?"on":"bad")} aria-hidden="true"></span><h2 id="fl-dh">${a.name}</h2><span class="tag">${a.revoked?"İptal edildi":a.online?"Çevrimiçi":a.lastSeen?"Sinyal yok":"Henüz bağlanmadı"}</span>${!a.local&&!a.revoked&&html`<button type="button" class="btn g s fl-dhead-act" onClick=${rotateKey}><${Icon} n="key" s=${14}/> Filo anahtarı oluştur / yenile</button>`}<button type="button" class="btn s" style=${!a.local&&!a.revoked?undefined:{marginLeft:"auto"}} onClick=${()=>{location.hash="#yonetim-komuta?ajan="+encodeURIComponent(id)}}>Canlı Konuş (${app.assistant||"Ajan"})</button></div>
  <div class="seg core-tabs" role="tablist">${tabs.map(([k,l,n])=>html`<button key=${k} role="tab" aria-selected=${tab===k} class=${tab===k?"on":""} onClick=${()=>{setTab(k);r.refresh()}}>${l}${n?html` <b class="core-n">${n}</b>`:""}</button>`)}</div>
  ${code&&html`<div class="box"><${FleetCode} c=${code} toast=${toast}/></div>`}
  ${tab==="ozet"&&html`<div class="box"><dl class="fl-info">${info.map(([k,v])=>html`<div key=${k}><dt>${k}</dt><dd>${v}</dd></div>`)}</dl>
   ${!a.revoked&&html`<div class="core-acts"><button class="btn s" disabled=${!!busy} onClick=${()=>cmd("scan")}>${busy==="scan"?"Gönderiliyor…":"Şimdi tara"}</button><button class="btn g s" disabled=${!!busy} onClick=${()=>cmd(a.auto?"auto_off":"auto_on")}>${a.auto?"Otomatik işleri durdur":"Otomatik işleri aç"}</button>
    ${!a.local&&html`<button class="btn g s" onClick=${rotateKey}>Filo anahtarı (gfa_…) yenile</button><button class="btn g s" onClick=${()=>danger("revoke",a.name+" filodan çıkarılsın mı? Ajan artık sinyal gönderemez ve komut alamaz.")}>Bağlantıyı iptal et</button>`}</div>`}</div>
   <h3 class="fl-h3">Açık bulgular (${a.open.length})</h3>
   ${a.open.length?html`<div class="core-list">${a.open.map(f=>{const [lv,col]=CORE_LV[f.level]||CORE_LV.orta;const b=k=>busy==="decide"+f.id&&k;return html`<article class="box core-f" key=${f.id}><div class="core-fh"><span class="core-dot" style=${{background:col}} aria-hidden="true"></span><b>${f.title}</b></div>
    <div class="core-meta"><span>${lv} öncelik</span><span>${f.area}</span><span>${f.ruleName}</span><span>${coreAgo(f.created)} açıldı</span></div>${f.detail&&f.detail!==f.title&&html`<p>${f.detail}</p>`}
    ${!a.revoked&&html`<div class="core-acts">${f.canApply&&html`<button class="btn s" disabled=${!!busy} onClick=${()=>cmd("decide",{finding:f.id,decision:"apply"})}>${f.applyLabel||"Uygula"}</button>`}
     <button class="btn g s" disabled=${!!busy} onClick=${()=>cmd("decide",{finding:f.id,decision:"done"})}>Çözüldü</button><button class="btn g s" disabled=${!!busy} onClick=${()=>cmd("decide",{finding:f.id,decision:"dismiss"})}>Şimdi değil</button><button class="btn g s" disabled=${!!busy} onClick=${()=>cmd("decide",{finding:f.id,decision:"false_alarm"})}>Yanlış alarm</button></div>`}
    ${!f.canApply&&f.risk!=="safe"&&html`<small class="fl-note">Bu iş (para, sipariş, hesap, yayın ya da müşteri adına paylaşım) yalnız o sunucunun kendi yönetim panelinde onaylanır.</small>`}</article>`})}</div>`:html`<div class="empty">Bu sunucuda açık bulgu yok.</div>`}`}
  ${tab==="olay"&&html`<div class="seg mini fl-evf" role="group" aria-label="Olay süzgeci">${FL_EVF.map(([k,l])=>html`<button key=${k} class=${kind===k?"on":""} aria-pressed=${kind===k} onClick=${()=>setKind(k)}>${l}</button>`)}</div>
   ${d.events.length?html`<ol class="box core-log">${d.events.map(l=>html`<li key=${l.id}><${Icon} n=${CORE_LOG[l.kind]||"dot"} s=${14}/><span>${l.text}</span><small>${coreAgo(l.created)}</small></li>`)}</ol>`:html`<div class="empty">Bu süzgeçte olay yok.</div>`}`}
  ${tab==="ekran"&&(d.shots.length?html`<div class="fl-shots">${d.shots.map(s=>html`<${FleetShot} key=${s.id} agent=${id} shot=${s} onOpen=${setBig}/>`)}</div>`:html`<div class="empty">Henüz ekran görüntüsü yok. Arayüz denetimi ya da ajanın sunucusundan eklenen görüntüler burada görünür.</div>`)}
  ${tab==="kural"&&html`<div class="box core-watch">${a.rules.length?a.rules.map(rl=>{const k=rl.muted?"off":rl.checkError?"err":rl.open?"bad":"ok";return html`<div class=${"core-w-row "+k} key=${rl.id}><span class="core-st" aria-hidden="true"></span><div class="core-w-b"><b>${rl.name}</b><small>${rl.area} · Son kontrol: ${coreAgo(rl.lastCheck)} · ${CORE_RISK[rl.risk]||CORE_RISK.link}${rl.open?" · "+rl.open+" açık bulgu":""}</small></div>
    ${!a.revoked&&html`<span class="core-acts">${rl.risk==="safe"&&!rl.muted&&html`<button class="btn g s" disabled=${!!busy} onClick=${()=>cmd(rl.auto?"rule_auto_off":"rule_auto_on",{rule:rl.id})}>${rl.auto?"Otomatiği kapat":"Otomatiği aç"}</button>`}<button class="btn g s" disabled=${!!busy} onClick=${()=>cmd(rl.muted?"rule_unmute":"rule_mute",{rule:rl.id})}>${rl.muted?"Yeniden aç":"Sustur"}</button></span>`}</div>`}):html`<p class="sub">Ajan henüz sinyal göndermedi.</p>`}</div>`}
  ${tab==="komut"&&(d.cmds.length?html`<ol class="box core-log">${d.cmds.map(c=>{const [l,col]=FL_CMD[c.status]||FL_CMD.bekliyor;return html`<li key=${c.id}><span class="fl-dot" style=${{background:col}} aria-hidden="true"></span><span>${c.label}${c.result?html` · <i>${c.result}</i>`:""}<br/><small>${c.by} · ${coreAgo(c.created)}</small></span><small style=${{color:col}}>${l}</small></li>`})}</ol>`:html`<div class="empty">Bu ajana henüz komut gönderilmedi.</div>`)}
  ${tab==="uygulama"&&html`<div class="fl-sess-grid">
   <div class="box fl-app"><h3 class="fl-h3">${app.name||a.name}</h3>
    <dl class="fl-info">${[["Canlı adres",a.siteUrl?html`<a href=${a.siteUrl} target="_blank" rel="noopener">${a.siteUrl.replace(/^https:\/\//,"")}</a>`:"—"],["İçindeki asistan",app.assistant||(a.local?"Core agent":"—")],["Teknoloji",app.stack||"—"],["Uygulama sürümü",app.version||a.version||"—"],["Geliştirme deposu",d.dev?.project?.repo||"Kapalı"],["Bağlantı",a.local?"Bu sunucu":"Ajan filosu anahtarı"],["Son sinyal",a.lastSeen?coreAgo(a.lastSeen):"henüz yok"]].map(([k,val])=>html`<div key=${k}><dt>${k}</dt><dd>${val}</dd></div>`)}</dl>
    <p class="fl-note">Müşteri: ${d.customer?html`<b>${d.customer.company}</b> (Müşteri portföyü)`:"bağlı değil — Müşteri portföyünden bağlanır"}${d.aiMonth?html` · Bu ay yapay zekâ: <b>${usdFmt(d.aiMonth.usd)}</b> ${tlFmt(d.aiMonth.tl)}`:""}</p>
    ${app.features?.length>0?html`<h3 class="fl-h3">Özellikler</h3><ul class="fl-feats">${app.features.map(f=>html`<li key=${f.name}><b>${f.name}</b>${f.desc?html`<span>${f.desc}</span>`:""}</li>`)}</ul>`:html`<p class="fl-note">Uygulama kendini tanıtan bir sinyal gönderince özellikleri burada görünür.</p>`}
    ${!a.local&&html`<div class="fl-form"><input class="in" aria-label="Canlı adres" placeholder="https://…" value=${siteIn??(a.siteUrl||"")} onInput=${e=>setSiteIn(e.target.value)}/><button class="btn g s" disabled=${!!busy} onClick=${()=>{setBusy("site");api("PUT","/api/admin/fleet/agents/"+id,{siteUrl:siteIn??a.siteUrl??""}).then(j=>{put(j);setSiteIn(null);toast("Canlı adres kaydedildi")}).catch(e=>toast(e.message)).finally(()=>setBusy(""))}}>Kaydet</button></div>`}
    ${!a.local&&!a.revoked&&html`<div class="core-acts"><button type="button" class="btn s" onClick=${rotateKey}><${Icon} n="key" s=${14}/> Ajan filosu anahtarı (gfa_…) yenile</button></div>`}
    <details class="core-why"><summary>Ajan bu uygulamaya nasıl bağlanır?</summary><ol class="fl-how"><li>Merkezde ajan eklenir; tek seferlik bağlantı kodu (filo anahtarı) üretilir.</li><li>Anahtar uygulamanın sunucusuna yazılır (EczaB2B'de GitHub Secrets › “Gitmapp ajan anahtari” iş akışı). Anahtar tarayıcıya ve yapay zekâya hiç gitmez.</li><li>Uygulama birkaç dakikada bir kendini tanıtan sinyal gönderir: ad, adres, asistan, özellikler.</li><li>Geliştirme modu açılınca uygulamanın yöneticisi istek yazar; Kod Ajanı seçili depoda ayrı dalda çalışır. Her iş Yetkiler sekmesindeki izne bağlıdır.</li></ol></details></div>
   <div class="box"><b>Canlı sayfa</b><${FleetLive} base=${a.siteUrl}/></div></div>`}
  ${tab==="gelistir"&&sess&&html`<${FleetSession} agentId=${id} sid=${sess} siteUrl=${a.siteUrl} toast=${toast} back=${()=>{setSess(null);r.refresh()}}/>`}
  ${tab==="gelistir"&&!sess&&html`<div class="box fl-dev"><h3 class="fl-h3">Geliştirme modu</h3>
   <p class="sub">Açıkken bu uygulamanın yöneticisi, uygulamanın içinden ne istediğini yazar; Kod Ajanı seçtiğin depoda proje üzerinde çalışır: dosyaları okur, değişikliği ayrı bir dalda yapar, testleri çalıştırır ve sonucu gösterir. Ajan kendisi yayına almaz: yayın yalnız yöneticinin “Yayına al” dokunuşuyla ve testler geçtiyse olur. Veritabanı ya da ödeme, fatura, yetki dosyası değiştiyse ayrıca onay istenir.</p>
   ${!d.dev?.available?html`<p class="fl-err">Kod Ajanı bu sunucuda kurulu değil.</p>`:html`<label class="fl-form"><span class="sub" style=${{alignSelf:"center"}}>Geliştirilecek depo</span><select class="in" aria-label="Geliştirilecek depo" disabled=${busy==="dev"||a.local} value=${d.dev.project?.id||""} onChange=${e=>setDev(e.target.value)}><option value="">Kapalı</option>${d.dev.projects.map(p=>html`<option key=${p.id} value=${p.id}>${p.title||p.repo}${p.title&&p.title!==p.repo?" · "+p.repo:""}</option>`)}</select></label>
    ${!d.dev.projects.length&&html`<p class="fl-note">Önce Kod Ajanı sayfasında bir proje (depo) ekle.</p>`}${a.local&&html`<p class="fl-note">Bu sunucu kendi geliştirmesini Kod Ajanı sayfasından yapar.</p>`}`}
   ${!a.local&&!a.revoked&&html`<div class="core-acts"><button type="button" class="btn g s" onClick=${rotateKey}><${Icon} n="key" s=${14}/> Bu uygulama için filo anahtarı (gfa_…) yenile</button></div>`}</div>
   ${!sess&&d.dev?.sessions?.length?html`<ol class="box core-log">${d.dev.sessions.map(x=>{const [l,col]=DEV_ST[x.status]||DEV_ST.acik;return html`<li key=${x.id} class="fl-sess-row"><span class="fl-dot" style=${{background:col}} aria-hidden="true"></span><span><button class="fl-link" onClick=${()=>setSess(x.id)}>${x.title}</button>${x.page?html` · <small>${x.page}</small>`:""}<br/><small>${coreAgo(x.updated)}${x.pr?html` · <a href=${x.pr.url} target="_blank" rel="noopener">PR #${x.pr.number}</a>`:""}${(x.flags||[]).map(f=>html` · <span class="tag">${DEV_FLAG[f]||f}</span>`)}</small></span><small style=${{color:col}}>${l}</small></li>`})}</ol>`:d.dev?.project?html`<div class="empty">Henüz geliştirme oturumu yok. Uygulamanın yöneticisi ilk isteğini yazdığında burada görünür.</div>`:""}`}
  ${tab==="yetki"&&d.perms&&html`<${FleetPerms} id=${id} perms=${d.perms} setOwn=${put} toast=${toast}/>`}
  ${big&&html`<div class="fl-big" role="dialog" aria-modal="true" aria-label=${big.title} onClick=${()=>setBig(null)}><figure onClick=${e=>e.stopPropagation()}><img src=${big.src} alt=${big.title}/><figcaption>${big.title} · ${coreAgo(big.created)} <button class="btn g s" onClick=${()=>setBig(null)}>Kapat</button></figcaption></figure></div>`}
 </section>`;
}
function FleetCode({c,toast,onOpenAgent,repoMap}){
 const boundRepo=c.devRepo||(c.agent?.devProject&&repoMap?.[c.agent.devProject])||"";
 return html`<div class="fl-creds">
 <div class="fl-token-box"><p><b>Ajan filosu anahtarı hazır (gfa_…)</b> · Yalnızca bir kez gösterilir; şimdi kopyalayıp güvenle sakla.</p>
  <div class="fl-code-row"><input class="in fl-mono" readonly aria-label="Ajan filosu anahtarı" value=${c.token} onFocus=${e=>e.target.select()}/><button type="button" class="btn s" onClick=${()=>copyText(c.token,toast,"Ajan filosu anahtarı (gfa_) kopyalandı")}><${Icon} n="copy" s=${14}/> Filo anahtarını kopyala</button></div>
  <p class="fl-note">Harici uygulamalar (ör. EczaB2B › GitHub Secrets <code>GITMAPP_AGENT_KEY</code> ve “Gitmapp ajan anahtari” iş akışı) için bu <code>gfa_…</code> anahtarını yapıştır.</p>
  ${c.agent&&(boundRepo?html`<p class="fl-note"><b>Bağlı depo:</b> <code>${boundRepo}</code>${c.profile?html` · <b>Başlangıç yetkisi:</b> ${c.profile}`:""}</p>`:html`<p class="fl-err">Uyarı: Geliştirme deposu henüz seçilmedi (Yalnız izleme). Harici uygulamada geliştirme modunu açmak için ajanı açıp Geliştirme sekmesinden depoyu seçin.</p>${onOpenAgent&&html`<div class="core-acts"><button type="button" class="btn g s" onClick=${()=>onOpenAgent(c.agent.id)}>Ajanı aç ve depo bağla</button></div>`}`)}</div>
 <div class="fl-code"><p><b>Gitmapp sunucu bağlantı kodu hazır.</b> Ajanın kurulu olduğu başka bir Gitmapp sunucusunda <b>Ajan filosu › Bu sunucuyu merkeze bağla</b> alanına yapıştır.</p>
  <div class="fl-code-row"><input class="in" readonly aria-label="Bağlantı kodu" value=${c.code} onFocus=${e=>e.target.select()}/><button type="button" class="btn g s" onClick=${()=>copyText(c.code,toast,"Bağlantı kodu kopyalandı")}>Bağlantı kodunu kopyala</button></div>
  <details class="core-why"><summary>Sunucu ortam değişkenleri (FLEET_HUB / FLEET_TOKEN)</summary><pre class="fl-pre">FLEET_HUB=${c.hub}\nFLEET_TOKEN=${c.token}</pre></details></div>
</div>`}
const normFleetKey=s=>String(s||"").toLocaleLowerCase("tr").replace(/[^a-z0-9çğıöşü]+/g,"");
function AdminFleet({toast}){
 const r=useRemoteData("/api/admin/fleet","filo",true);const [sel,setSel]=useState(null);const [name,setName]=useState("");const [env,setEnv]=useState("musteri");const [siteUrl,setSiteUrl]=useState("");const [devProject,setDevProject]=useState("");const [devTouched,setDevTouched]=useState(false);const [profile,setProfile]=useState("izleme");const [profTouched,setProfTouched]=useState(false);const [made,setMade]=useState(null);const [conn,setConn]=useState("");const [busy,setBusy]=useState("");const [own,setOwn]=useState(null);const nameRef=useRef(null);
 useEffect(()=>{setOwn(null)},[r.data]);useEffect(()=>{const t=setInterval(()=>r.refresh(),15000);return()=>clearInterval(t)},[]);
 const d=own||r.data;
 const onNameInput=v=>{
  setName(v);
  if(devTouched||!d?.devProjects?.length)return;
  const k=normFleetKey(v);
  if(k.length<3){setDevProject("");if(!profTouched)setProfile("izleme");return}
  const hits=d.devProjects.filter(p=>{
   const keys=[normFleetKey(p.repo?.split("/").pop()),normFleetKey(p.repo),normFleetKey(p.title)].filter(Boolean);
   return keys.some(pk=>pk===k||pk.includes(k)||k.includes(pk));
  });
  if(hits.length===1){setDevProject(hits[0].id);if(!profTouched)setProfile("gelistirici")}
 };
 const add=()=>{setBusy("add");api("POST","/api/admin/fleet/agents",{name,env,...(siteUrl.trim()?{siteUrl:siteUrl.trim()}:{}),...(devProject?{devProject}:{}),profile}).then(j=>{setMade(j);setName("");setSiteUrl("");setDevProject("");setDevTouched(false);setProfile("izleme");setProfTouched(false);toast("Ajan filosu anahtarı (gfa_) oluşturuldu");r.refresh()}).catch(e=>toast(e.message)).finally(()=>setBusy(""))};
 const connect=()=>{setBusy("conn");api("PUT","/api/admin/fleet/connect",{code:conn}).then(j=>{setOwn(j);setConn("");toast("Bu sunucu merkeze bağlandı")}).catch(e=>toast(e.message)).finally(()=>setBusy(""))};
 const disconnect=()=>{if(!confirm("Merkez bağlantısı kesilsin mi? Bu sunucu artık sinyal göndermez."))return;api("DELETE","/api/admin/fleet/connect").then(j=>{setOwn(j);toast("Bağlantı kesildi")}).catch(e=>toast(e.message))};
 if(sel)return html`<section><h1>Ajan filosu</h1><${FleetDetail} id=${sel} toast=${toast} back=${()=>{setSel(null);r.refresh()}} reload=${r.refresh}/></section>`;
 const repoMap=Object.fromEntries((d?.devProjects||[]).map(p=>[p.id,p.repo]));
 return html`<section class="fl"><div class="fl-head"><h1>Ajan filosu</h1><div style=${{display:"flex",gap:"8px",flexWrap:"wrap"}}><button type="button" class="btn s" onClick=${()=>location.hash="#yonetim-komuta"}>Yönetim Komuta & EczaB2B Oti</button><button type="button" class="btn g s" onClick=${()=>{nameRef.current?.scrollIntoView({behavior:"smooth",block:"center"});nameRef.current?.focus()}}><${Icon} n="plus" s=${14}/> Yeni ajan ve anahtar</button></div></div>
  <p class="sub">Core agent'ın ya da Oti gibi uygulama içi asistanın çalıştığı her sunucuyu buradan izle, yetkilendir ve yönet. Komutların ajanın bir sonraki sinyalinde (${d?flDur(d.interval):"birkaç dakika"} içinde) uygulanır. Para, sipariş, hesap ve onaylı yayın işleri merkezden kendiliğinden yapılmaz.</p>
  ${!d?html`<${LoadState} request=${r}/>`:html`
  <div class="core-stats">${[["Ajan",d.totals.agents],["Çevrimiçi",d.totals.online],["Açık bulgu",d.totals.open],["Yüksek öncelik",d.totals.high],["7 günde düzeltme",d.totals.fixes7],["Karar bekleyen istek",d.totals.requests||0]].map(([l,v])=>html`<div class="st" key=${l}><b>${v}</b><span>${l}</span></div>`)}</div>
  <div class="fl-grid">
   <div class="box"><h3 class="fl-h3">Ajan filosu anahtarı oluştur (Yeni ajan)</h3><p class="sub">EczaB2B gibi harici bir uygulamayı veya başka bir Gitmapp sunucusunu merkeze bağla. Tek seferlik <code>gfa_…</code> ajan filosu anahtarı ve bağlantı kodu anında üretilir.</p>
    <div class="fl-form-grid"><input ref=${nameRef} class="in" aria-label="Ajan adı" placeholder="Ör. EczaB2B veya Kafe Avlu sunucusu" value=${name} onInput=${e=>onNameInput(e.target.value)}/>
     <select class="in" aria-label="Ortam" value=${env} onChange=${e=>setEnv(e.target.value)}>${["musteri","canli","test","diger"].map(k=>html`<option key=${k} value=${k}>${FL_ENV[k]}</option>`)}</select>
     <input class="in" aria-label="Canlı adres" placeholder="https://eczab2b.com (isteğe bağlı)" value=${siteUrl} onInput=${e=>setSiteUrl(e.target.value)}/>
     ${d.devProjects?.length>0&&html`<select class="in" aria-label="Geliştirme deposu" value=${devProject} onChange=${e=>{const v=e.target.value;setDevTouched(true);setDevProject(v);if(!profTouched)setProfile(v?"gelistirici":"izleme")}}><option value="">Geliştirme deposu (isteğe bağlı)</option>${d.devProjects.map(p=>html`<option key=${p.id} value=${p.id}>${p.title||p.repo}${p.title&&p.title!==p.repo?" · "+p.repo:""}</option>`)}</select>`}
     ${d.profiles&&html`<select class="in" aria-label="Başlangıç yetki profili" value=${profile} onChange=${e=>{setProfTouched(true);setProfile(e.target.value)}}>${Object.entries(d.profiles).map(([k,p])=>html`<option key=${k} value=${k}>Yetki: ${p.name}</option>`)}</select>`}</div>
    <div class="core-acts"><button type="button" class="btn s" disabled=${!name.trim()||!!busy} onClick=${add}><${Icon} n="key" s=${14}/> ${busy==="add"?"Oluşturuluyor…":"Ajan filosu anahtarı oluştur"}</button></div>
    ${made&&html`<${FleetCode} c=${made} toast=${toast} onOpenAgent=${setSel} repoMap=${repoMap}/>`}</div>
   <div class="box"><h3 class="fl-h3">Bu sunucuyu merkeze bağla</h3>
    ${d.client.connected?html`<p class="sub">Merkeze bağlı: <b>${(()=>{try{return new URL(d.client.hub).host}catch{return d.client.hub}})()}</b> · son sinyal ${coreAgo(d.client.lastOk)}</p>${d.client.lastError&&html`<p class="fl-err" role="alert">${d.client.lastError}</p>`}<button class="btn g s" onClick=${disconnect}>Bağlantıyı kes</button>`
    :html`<p class="sub">Merkezdeki Ajan filosu sayfasından aldığın bağlantı kodunu yapıştır. Bu sunucunun Core agent'ı sinyal, olay ve ekran görüntülerini merkeze gönderir.</p>
     <div class="fl-form"><input class="in" aria-label="Bağlantı kodu" placeholder="Bağlantı kodu" value=${conn} onInput=${e=>setConn(e.target.value)}/><button class="btn s" disabled=${!conn.trim()||!!busy} onClick=${connect}>${busy==="conn"?"Bağlanıyor…":"Bağla"}</button></div>`}</div>
  </div>
  <div class="fl-list">${d.agents.map(a=>html`<button class=${"box fl-card"+(a.revoked?" off":"")} key=${a.id} onClick=${()=>setSel(a.id)}>
   <div class="fl-ch"><span class=${"fl-dot "+(a.revoked||!a.lastSeen?"off":a.online?"on":"bad")} aria-hidden="true"></span><b>${a.name}</b><span class="tag">${FL_ENV[a.env]||a.env}</span>${a.devProject&&repoMap[a.devProject]?html`<span class="tag">${repoMap[a.devProject]}</span>`:""}${a.pending?html`<span class="tag">${a.pending} komut bekliyor</span>`:""}${a.requests?html`<span class="tag fl-tag-warn">${a.requests} istek kararını bekliyor</span>`:""}</div>
   <div class="core-meta"><span>${a.revoked?"İptal edildi":a.online?"Çevrimiçi · son sinyal "+coreAgo(a.lastSeen):a.lastSeen?"Sinyal yok · son "+coreAgo(a.lastSeen):"Henüz bağlanmadı"}</span>${a.host&&html`<span>${a.host}</span>`}${a.version&&html`<span>v${a.version}</span>`}${a.uptime?html`<span>Açık: ${flDur(a.uptime)}</span>`:""}</div>
   <div class="fl-nums"><span><b>${a.counts.open||0}</b> açık bulgu</span><span><b>${a.counts.high||0}</b> yüksek</span><span><b>${a.fixes7}</b> düzeltme (7 gün)</span><span><b>${a.shots}</b> ekran görüntüsü</span><span>${a.auto?"Güvenli işler otomatik":"Her iş onayınla"}</span></div></button>`)}</div>`}
 </section>`;
}
// ---------- v6.19 Müşteri portföyü: şirket, uygulamalar, sözleşmeler, tahsilat, bakiye ve yapay zekâ harcaması ----------
const tlFmt=k=>k==null?"—":(k/100).toLocaleString("tr-TR",{style:"currency",currency:"TRY",maximumFractionDigits:0});
const usdFmt=u=>"$"+(+u||0).toLocaleString("tr-TR",{minimumFractionDigits:2,maximumFractionDigits:4});
const numFmt=n=>(+n||0).toLocaleString("tr-TR");
function PfAi({ai}){
 const row=(cells,k)=>html`<tr key=${k}>${cells.map((c,i)=>html`<td key=${i}>${c}</td>`)}</tr>`;
 return html`<div class="pf-ai">
  <h4>Uygulama içi asistan</h4>${ai.app.length?html`<div class="adm-table"><table><thead><tr><th>Model</th><th>İstek</th><th>Token</th><th>Uygulama kredisi</th><th>Maliyet</th></tr></thead><tbody>${ai.app.map((r,i)=>row([r.model,numFmt(r.requests),numFmt((+r.input||0)+(+r.output||0)),numFmt(Math.round((+r.credits||0)*100)/100),html`${usdFmt(r.usd)} <small>${tlFmt(r.tl)}</small>`],i))}</tbody></table></div>`:html`<p class="fl-note">Uygulama henüz asistan kullanımı bildirmedi.</p>`}
  <h4>Geliştirme (Kod Ajanı)</h4>${ai.dev.length?html`<div class="adm-table"><table><thead><tr><th>Model</th><th>Çalıştırma</th><th>Token</th><th>Gitmapp kredisi</th><th>Maliyet</th></tr></thead><tbody>${ai.dev.map((r,i)=>row([r.model||"—",numFmt(r.runs),numFmt(r.tokens),numFmt(Math.round((+r.credits||0)*100)/100),html`${usdFmt(r.usd)} <small>${tlFmt(r.tl)}</small>`],i))}</tbody></table></div>`:html`<p class="fl-note">Bu dönemde geliştirme yapılmadı.</p>`}
  <p class="pf-total">Toplam: <b>${usdFmt(ai.usd)}</b> · ${tlFmt(ai.tl)}</p></div>`}
function PfCustomer({id,toast,fleet,onChange}){
 const r=useRemoteData("/api/admin/portfolio/customers/"+id,"pf-"+id,true);const [own,setOwn]=useState(null);const [busy,setBusy]=useState("");const [per,setPer]=useState("month");
 const [k,setK]=useState({title:"",kind:"yillik",amount:"",start:"",end:"",agentId:""});const [col,setCol]=useState({amount:"",paidAt:"",contractId:"",method:"havale"});const [acc,setAcc]=useState("");const [link,setLink]=useState("");
 useEffect(()=>{setOwn(null)},[r.data]);
 const d=own||r.data;if(!d)return html`<${LoadState} request=${r}/>`;
 const go=(key,fn,ok)=>{setBusy(key);fn().then(j=>{setOwn(j);onChange();if(ok)toast(ok)}).catch(e=>toast(e.message)).finally(()=>setBusy(""))};
 const c=d.customer;const free=(fleet||[]).filter(a=>!a.local&&!d.agents.some(x=>x.id===a.id));
 return html`<div class="pf-detail">
  <div class="box"><h2 class="fl-h3" style=${{marginTop:0}}>${c.company}</h2><p class="fl-note">${[c.contact,c.email,c.phone,c.tax_no&&("VKN "+c.tax_no)].filter(Boolean).join(" · ")||"İletişim bilgisi yok"}</p>
   <div class="core-stats">${[["Bu ay gelir payı",tlFmt(d.revenueMonth)],["Bu ay yapay zekâ",tlFmt(d.ai.month.tl)],["Bu ay kalan (marj)",tlFmt(d.marginMonth)],["Açık alacak",tlFmt(d.contracts.reduce((s,x)=>s+(x.due||0),0))]].map(([l,v])=>html`<div class="st" key=${l}><b>${v}</b><span>${l}</span></div>`)}</div></div>
  <div class="box"><h3 class="fl-h3">Uygulamalar</h3>${d.agents.length?html`<ul class="pf-list">${d.agents.map(a=>html`<li key=${a.id}><b>${a.name}</b>${a.siteUrl&&html` · <a href=${a.siteUrl} target="_blank" rel="noopener">${a.siteUrl.replace(/^https?:\/\//,"")}</a>`}<small>${a.app?.assistant?" · "+a.app.assistant:""}${a.dev?" · geliştirme açık":""} · son sinyal ${coreAgo(a.lastSeen)}</small><button class="btn g s" disabled=${!!busy} onClick=${()=>go("un"+a.id,()=>api("PUT","/api/admin/portfolio/customers/"+id,{unlinkAgent:a.id}),"Uygulama ayrıldı")}>Ayır</button></li>`)}</ul>`:html`<p class="fl-note">Bu müşteriye bağlı uygulama yok.</p>`}
   ${free.length>0&&html`<div class="fl-form"><select class="in" aria-label="Bağlanacak uygulama" value=${link} onChange=${e=>setLink(e.target.value)}><option value="">Ajan filosundan uygulama seç</option>${free.map(a=>html`<option key=${a.id} value=${a.id}>${a.name}</option>`)}</select><button class="btn g s" disabled=${!link||!!busy} onClick=${()=>go("link",()=>api("PUT","/api/admin/portfolio/customers/"+id,{agentId:link}).then(j=>{setLink("");return j}),"Uygulama bağlandı")}>Bağla</button></div>`}</div>
  <div class="box"><h3 class="fl-h3">Sözleşmeler</h3>${d.contracts.length?html`<div class="adm-table"><table><thead><tr><th>Sözleşme</th><th>Tür</th><th>Tutar</th><th>Dönem</th><th>Tahsil / kalan</th><th>Durum</th></tr></thead><tbody>${d.contracts.map(x=>html`<tr key=${x.id}><td>${x.title}${x.renewSoon?html` <span class="tag fl-tag-warn">${x.daysLeft} gün kaldı</span>`:""}</td><td>${x.kindLabel}</td><td>${tlFmt(x.amount)}</td><td>${x.start||"—"} → ${x.end||"—"}</td><td>${tlFmt(x.paid)}${x.due!=null?" / "+tlFmt(x.due):""}</td>
    <td><select class="in" aria-label=${x.title+" durumu"} disabled=${!!busy} value=${x.status} onChange=${e=>go("k"+x.id,()=>api("PUT","/api/admin/portfolio/contracts/"+x.id,{status:e.target.value}),"Sözleşme güncellendi")}>${["teklif","aktif","bitti","iptal"].map(s=>html`<option key=${s} value=${s}>${({teklif:"Teklif",aktif:"Aktif",bitti:"Süresi doldu",iptal:"İptal"})[s]}</option>`)}</select></td></tr>`)}</tbody></table></div>`:html`<p class="fl-note">Henüz sözleşme yok.</p>`}
   <div class="pf-form"><input class="in" aria-label="Sözleşme adı" placeholder="Ör. EczaB2B yıllık lisans" value=${k.title} onInput=${e=>setK({...k,title:e.target.value})}/>
    <select class="in" aria-label="Sözleşme türü" value=${k.kind} onChange=${e=>setK({...k,kind:e.target.value})}><option value="yillik">Yıllık</option><option value="aylik">Aylık</option><option value="tek">Tek seferlik</option></select>
    <input class="in" aria-label="Tutar (TL)" inputmode="decimal" placeholder="Tutar (TL)" value=${k.amount} onInput=${e=>setK({...k,amount:e.target.value})}/>
    <input class="in" type="date" aria-label="Başlangıç" value=${k.start} onInput=${e=>setK({...k,start:e.target.value})}/><input class="in" type="date" aria-label="Bitiş" value=${k.end} onInput=${e=>setK({...k,end:e.target.value})}/>
    <select class="in" aria-label="Uygulama" value=${k.agentId} onChange=${e=>setK({...k,agentId:e.target.value})}><option value="">Uygulama (isteğe bağlı)</option>${d.agents.map(a=>html`<option key=${a.id} value=${a.id}>${a.name}</option>`)}</select>
    <button class="btn s" disabled=${!!busy||!(+String(k.amount).replace(",","."))} onClick=${()=>go("k",()=>api("POST","/api/admin/portfolio/customers/"+id+"/contracts",{...k,amount:+String(k.amount).replace(/\./g,"").replace(",",".")}).then(j=>{setK({title:"",kind:"yillik",amount:"",start:"",end:"",agentId:""});return j}),"Sözleşme eklendi")}>Sözleşme ekle</button></div></div>
  <div class="box"><h3 class="fl-h3">Tahsilatlar</h3>${d.collections.length?html`<ol class="core-log">${d.collections.map(x=>html`<li key=${x.id} class=${x.voided?"pf-void":""}><${Icon} n="receipt" s=${14}/><span>${tlFmt(x.amount)} · ${x.method}${x.note?" · "+x.note:""}${x.voided?" · iptal":""}</span><small>${x.paid_at}${!x.voided?html` <button class="btn g s" disabled=${!!busy} onClick=${()=>{if(confirm("Bu tahsilat kaydı iptal edilsin mi? Kayıt silinmez, iptal olarak işaretlenir."))go("v"+x.id,()=>api("POST","/api/admin/portfolio/collections/"+x.id+"/void"),"Tahsilat iptal edildi")}}>İptal</button>`:""}</small></li>`)}</ol>`:html`<p class="fl-note">Tahsilat kaydı yok.</p>`}
   <div class="pf-form"><input class="in" aria-label="Tahsilat tutarı (TL)" inputmode="decimal" placeholder="Tutar (TL)" value=${col.amount} onInput=${e=>setCol({...col,amount:e.target.value})}/><input class="in" type="date" aria-label="Tahsilat tarihi" value=${col.paidAt} onInput=${e=>setCol({...col,paidAt:e.target.value})}/>
    <select class="in" aria-label="Sözleşme" value=${col.contractId} onChange=${e=>setCol({...col,contractId:e.target.value})}><option value="">${d.contracts.filter(x=>x.status==="aktif").length===1?"Sözleşme: "+d.contracts.find(x=>x.status==="aktif").title:"Sözleşme (isteğe bağlı)"}</option>${d.contracts.map(x=>html`<option key=${x.id} value=${x.id}>${x.title}</option>`)}</select>
    <select class="in" aria-label="Ödeme yolu" value=${col.method} onChange=${e=>setCol({...col,method:e.target.value})}>${["havale","kart","nakit","diğer"].map(m=>html`<option key=${m} value=${m}>${m[0].toUpperCase()+m.slice(1)}</option>`)}</select>
    <button class="btn s" disabled=${!!busy||!(+String(col.amount).replace(",","."))} onClick=${()=>go("c",()=>api("POST","/api/admin/portfolio/customers/"+id+"/collections",{...col,contractId:col.contractId||(()=>{const act=d.contracts.filter(x=>x.status==="aktif");return act.length===1?String(act[0].id):""})(),amount:+String(col.amount).replace(/\./g,"").replace(",",".")}).then(j=>{setCol({amount:"",paidAt:"",contractId:"",method:"havale"});return j}),"Tahsilat kaydedildi")}>Tahsilat kaydet</button></div>
   <p class="fl-note">Bu kayıt muhasebe kaydıdır; para hareketi yapmaz. Yanlış kayıt silinmez, iptal edilir.</p></div>
  <div class="box"><h3 class="fl-h3">Gitmapp hesabı</h3>${d.account?html`<p>${d.account.email} · Kredi bakiyesi <b>${numFmt(d.account.credits)}</b> · Bu ay harcanan <b>${numFmt(d.account.spentMonth)}</b> kredi</p>${d.account.payments.length?html`<ol class="core-log">${d.account.payments.map(p=>html`<li key=${p.id}><${Icon} n="card" s=${14}/><span>${tlFmt(p.amount)} · ${numFmt(p.credits)} kredi · ${p.method}</span><small>${p.status==="paid"?"Ödendi":p.status} · ${(p.paid||p.created||"").slice(0,10)}</small></li>`)}</ol>`:html`<p class="fl-note">Kredi ödemesi yok.</p>`}`
   :html`<p class="fl-note">Müşterinin Gitmapp hesabını bağlarsan kredi bakiyesi, harcaması ve ödemeleri burada görünür.</p><div class="fl-form"><input class="in" aria-label="Gitmapp hesabının e-postası" placeholder="Gitmapp hesabının e-postası" value=${acc} onInput=${e=>setAcc(e.target.value)}/><button class="btn g s" disabled=${!!busy||!acc.includes("@")} onClick=${()=>go("acc",()=>api("PUT","/api/admin/portfolio/customers/"+id,{account:acc}),"Hesap bağlandı")}>Bağla</button></div>`}</div>
  <div class="box"><div class="fl-sim-h"><h3 class="fl-h3" style=${{margin:0}}>Yapay zekâ harcaması</h3><div class="seg mini" role="group" aria-label="Dönem">${[["month","Bu ay"],["year","Bu yıl"]].map(([k2,l])=>html`<button key=${k2} class=${per===k2?"on":""} aria-pressed=${per===k2} onClick=${()=>setPer(k2)}>${l}</button>`)}</div></div>
   <${PfAi} ai=${d.ai[per]}/>${!d.fx&&html`<p class="fl-note">Döviz kuru alınamadı; TL karşılıkları gösterilemiyor.</p>`}</div>
 </div>`}
function AdminPortfolio({toast}){
 const r=useRemoteData("/api/admin/portfolio","portfoy",true);const fl=useRemoteData("/api/admin/fleet","filo",true);const [sel,setSel]=useState(null);const [n,setN]=useState({company:"",contact:"",email:"",phone:""});const [busy,setBusy]=useState(false);
 const d=r.data;
 const add=()=>{setBusy(true);api("POST","/api/admin/portfolio/customers",n).then(j=>{setN({company:"",contact:"",email:"",phone:""});r.refresh();setSel(j.customer.id);toast("Müşteri eklendi")}).catch(e=>toast(e.message)).finally(()=>setBusy(false))};
 return html`<section class="pf"><h1>Müşteri portföyü</h1><p class="sub">Her müşterinin şirketi, uygulamaları, sözleşmeleri ve yıllık ücreti, tahsilatları, Gitmapp bakiyesi ve yapay zekâ harcaması tek yerde. Uygulamanın içindeki asistanın (ör. EczaB2B'de Oti) model bazında harcaması uygulamanın sinyaliyle gelir.</p>
  ${!d?html`<${LoadState} request=${r}/>`:html`
  <div class="core-stats">${[["Müşteri",d.totals.customers],["Aktif sözleşme",d.totals.activeContracts],["Yıllık tekrarlayan gelir",tlFmt(d.totals.arr)],["30 günde yenilenecek",d.totals.renewSoon],["Açık alacak",tlFmt(d.totals.due)],["Bu ay tahsilat",tlFmt(d.totals.collectedMonth)],["Bu ay yapay zekâ",tlFmt(d.totals.aiMonth)]].map(([l,v])=>html`<div class="st" key=${l}><b>${v}</b><span>${l}</span></div>`)}</div>
  <div class="pf-grid"><div class="pf-side">
   ${d.customers.map(c=>html`<button key=${c.id} class=${"box pf-card"+(sel===c.id?" on":"")} aria-current=${sel===c.id?"true":undefined} onClick=${()=>setSel(c.id)}><b>${c.company}</b><span>${c.apps.join(", ")||"Uygulama yok"}</span><span>${tlFmt(c.arr)} / yıl${c.renewSoon?html` · <span class="fl-tag-warn tag">Yenileme yakın</span>`:""}${c.due?" · alacak "+tlFmt(c.due):""}</span></button>`)}
   <div class="box pf-new"><b>Yeni müşteri</b><input class="in" aria-label="Şirket adı" placeholder="Şirket adı" value=${n.company} onInput=${e=>setN({...n,company:e.target.value})}/><input class="in" aria-label="Yetkili" placeholder="Yetkili" value=${n.contact} onInput=${e=>setN({...n,contact:e.target.value})}/><input class="in" aria-label="E-posta" placeholder="E-posta" value=${n.email} onInput=${e=>setN({...n,email:e.target.value})}/><input class="in" aria-label="Telefon" placeholder="Telefon" value=${n.phone} onInput=${e=>setN({...n,phone:e.target.value})}/><button class="btn s" disabled=${busy||!n.company.trim()} onClick=${add}>Ekle</button></div></div>
   <div class="pf-main">${sel?html`<${PfCustomer} key=${sel} id=${sel} toast=${toast} fleet=${fl.data?.agents} onChange=${r.refresh}/>`:html`<div class="empty">Bir müşteri seç ya da yeni müşteri ekle.</div>`}</div></div>`}
 </section>`}
// ---------- Yönetim › Yapay zekâ sağlayıcıları: SSH'sız anahtar yönetimi, anında geçerli ----------

// Yönetici › E-posta gönderimi: SMTP (Hostinger e-postası) ya da Resend, deneme ve gönderim kaydı
const MAIL_ST={gonderildi:["Gönderildi","#34d399"],bekliyor:["Kuyrukta","#facc15"],hata:["Hata","#f87171"]};
function AdminMail({toast,auth}){
 const [st,setSt]=useState(null),[err,setErr]=useState(""),[v,setV]=useState({}),[busy,setBusy]=useState(""),[to,setTo]=useState(""),[res,setRes]=useState(null);
 const load=()=>api("GET","/api/admin/mail").then(setSt).catch(e=>setErr(e.message));useEffect(()=>{load()},[]);
 const val=k=>v[k]!==undefined?v[k]:(st?.[k]??"");const set=(k,x)=>setV(o=>({...o,[k]:x}));
 const preset=([host,port])=>setV(o=>({...o,host,port}));
 async function save(e){e.preventDefault();setBusy("save");setErr("");try{const j=await api("PUT","/api/admin/mail",{host:val("host"),port:+val("port")||465,user:val("user"),from:val("from"),...(v.pass?{pass:v.pass}:{}),...(v.resend!==undefined?{resend:v.resend}:{})});setSt(j);setV({});toast("E-posta ayarları kaydedildi")}catch(er){setErr(er.message)}setBusy("")}
 async function test(){setBusy("test");setRes(null);try{const j=await api("POST","/api/admin/mail/test",{to:to||undefined});setSt(j);setRes({ok:true,t:"Gönderildi ("+j.via+", "+(j.ms/1000).toFixed(1)+" sn). Gelen kutunu kontrol et."})}catch(er){setRes({ok:false,t:er.message});load()}setBusy("")}
 async function retry(){setBusy("retry");try{setSt(await api("POST","/api/admin/mail/retry"));toast("Bekleyen ve hatalı e-postalar yeniden deneniyor")}catch(e){toast(e.message)}setBusy("")}
 if(err&&!st)return html`<section class="ai-adm"><p role="alert">${err}</p></section>`;if(!st)return html`<section class="ai-adm"><p class="sub">Yükleniyor…</p></section>`;
 const S=st.stats||{};
 return html`<section class="ai-adm">
  <div class="ai-sum"><span><${Icon} n="mail" s=${15}/> Durum: <b>${st.configured?(st.via==="smtp"?"SMTP · "+st.host:st.via==="resend"?"Resend":"Test kutusu"):"Yapılandırılmadı"}</b></span><span>Kaynak: <b>${st.source}</b></span><span>30 gün: <b style=${{color:"#34d399"}}>${S.gonderildi||0}</b> gönderildi · <b style=${{color:"#facc15"}}>${S.bekliyor||0}</b> kuyrukta · <b style=${{color:"#f87171"}}>${S.hata||0}</b> hata</span></div>
  ${!st.configured&&html`<div class="box ai-card mail-warn"><b>E-posta gönderimi kapalı.</b> Doğrulama, şifre sıfırlama, talep ve yayın bildirimleri kuyrukta bekliyor; ayarı kaydettiğin an son 2 günün bekleyenleri otomatik gönderilir.</div>`}
  <form class="box ai-card" onSubmit=${save}><div class="ai-h"><div><h2>Gönderim ayarları</h2><p>Hostinger e-postanla (önerilen): hPanel › E-postalar › bir posta kutusu oluştur (ör. bildirim@gitmapp.com), adresini ve şifresini buraya gir. Şifreler şifreli saklanır, geri gösterilmez.</p></div></div>
   <div class="ai-presets">${[["smtp.hostinger.com",465,"Hostinger (465 SSL)"],["smtp.hostinger.com",587,"Hostinger (587)"],["smtp.gmail.com",465,"Gmail (uygulama şifresi)"],["smtp.office365.com",587,"Outlook / 365"]].map(([h,p,l])=>html`<button type="button" key=${l} class=${"chip"+(val("host")===h&&+val("port")===p?" on":"")} onClick=${()=>preset([h,p])}>${l}</button>`)}</div>
   <div class="mail-grid">
    <label>SMTP sunucusu<input class="in" value=${val("host")} onInput=${e=>set("host",e.target.value)} placeholder="smtp.hostinger.com"/></label>
    <label>Port<select class="in" value=${String(val("port")||465)} onChange=${e=>set("port",+e.target.value)}>${[465,587,2525,25].map(p=>html`<option key=${p} value=${p}>${p}${p===465?" (SSL)":p===587?" (STARTTLS)":""}</option>`)}</select></label>
    <label>Kullanıcı (posta kutusu)<input class="in" autocomplete="off" value=${val("user")} onInput=${e=>set("user",e.target.value)} placeholder="bildirim@gitmapp.com"/></label>
    <label>Şifre ${st.passSet&&html`<small class="pill-ok">kayıtlı</small>`}<input class="in" type="password" autocomplete="new-password" value=${v.pass||""} onInput=${e=>set("pass",e.target.value)} placeholder=${st.passSet?"değiştirmek için yaz":"posta kutusu şifresi"}/></label>
    <label class="w2">Gönderen<input class="in" value=${val("from")} onInput=${e=>set("from",e.target.value)} placeholder="Gitmapp <bildirim@gitmapp.com>"/></label>
    <details class="w2"><summary>Resend ile göndermek istersen</summary><label>Resend API anahtarı ${st.resendSet&&html`<small class="pill-ok">kayıtlı</small>`}<input class="in" type="password" autocomplete="off" value=${v.resend||""} onInput=${e=>set("resend",e.target.value)} placeholder="re_…"/></label><p class="sub">Resend anahtarı varsa SMTP yerine o kullanılır. Gönderen alan adını Resend'de doğrulaman gerekir.</p></details>
   </div>
   ${err&&html`<p role="alert">${err}</p>`}
   <div class="mail-act"><button class="btn" disabled=${!!busy}>${busy==="save"?"Kaydediliyor…":"Kaydet"}</button>${st.source==="panel"&&html`<button type="button" class="btn g s" onClick=${async()=>{if(!confirm("Panel ayarı silinsin mi? Sunucu ortam değişkenleri varsa onlar kullanılır."))return;setSt(await api("DELETE","/api/admin/mail"))}}>Panel ayarını sil</button>`}</div></form>
  <div class="box ai-card"><div class="ai-h"><div><h2>Deneme e-postası</h2><p>Ayarları kaydettikten sonra gerçek bir e-posta gönderip yolu sına.</p></div></div>
   <div class="mail-act"><input class="in" type="email" aria-label="Deneme e-postası alıcısı" value=${to} onInput=${e=>setTo(e.target.value)} placeholder=${auth.user?.email||"alici@ornek.com"} style=${{flex:1,minWidth:0}}/><button type="button" class="btn s" disabled=${!st.configured||!!busy} onClick=${test}>${busy==="test"?"Gönderiliyor…":"Deneme gönder"}</button></div>
   ${res&&html`<p class=${res.ok?"mail-r ok":"mail-r bad"}>${res.t}</p>`}</div>
  <div class="box ai-card"><div class="ai-h"><div><h2>Gönderim kaydı</h2><p>Son 60 e-posta. İçerikler (bağlantılar dahil) şifreli tutulur ve gönderilince silinir; hatalılar 4 kez denenir.</p></div>${(S.hata||S.bekliyor)?html`<button type="button" class="btn g s" disabled=${!!busy||!st.configured} onClick=${retry}>Yeniden dene</button>`:""}</div>
   ${st.log.length?html`<div class="mail-log">${st.log.map(r=>html`<div key=${r.id} class="mail-row"><i style=${{background:(MAIL_ST[r.status]||[0,"#888"])[1]}}></i><span><b>${r.kindTr}</b><small>${r.to_addr} · ${r.created}${r.via?" · "+r.via:""}</small>${r.error&&html`<small class="mail-e">${r.error}</small>`}</span><em>${(MAIL_ST[r.status]||[r.status])[0]}${r.tries>1?" · "+r.tries+". deneme":""}</em></div>`)}</div>`:html`<p class="sub">Henüz e-posta yok.</p>`}</div>
 </section>`}
/* ---------- v5.72 Canlı yapay zekâ: şu an hangi iş hangi modelle, son istekler, harcama ---------- */
const AI_KIND={build:"Üretim",update:"Düzenleme",plan:"Plan / yapılacaklar",review:"Kontrol",copilot:"Asistan",rehber:"Rehber",prototype:"Prototip",github:"GitHub dönüştürme","radar-design":"Radar tasarımı",chat:"Diğer"};
const modelKey=id=>String(id||"").toLowerCase().replace(/^.*\//,"").replace(/[^a-z0-9]/g,"");
const PROVIDER_NAMES={lmstudio:"LM Studio Cloud",openai:"OpenAI",openrouter:"OpenRouter",anthropic:"Anthropic",gemini:"Gemini",deepseek:"DeepSeek",hostinger:"Hostinger"};
const SERVED={ana:"ana",openrouter:"yedek · OpenRouter",anthropic:"yedek · Anthropic",openai:"yedek · OpenAI",gemini:"yedek · Gemini",deepseek:"yedek · DeepSeek",hostinger:"yedek · Hostinger"};
const usdF=n=>n==null?"—":"$"+(+n).toLocaleString("tr-TR",{minimumFractionDigits:n&&Math.abs(n)<0.1?4:2,maximumFractionDigits:n&&Math.abs(n)<0.1?4:2});
const tryF=(n,fx)=>n==null||!fx?"":"≈ "+(n*fx).toLocaleString("tr-TR",{style:"currency",currency:"TRY",maximumFractionDigits:2});
const kTok=n=>n==null?"–":n>=1000?(n/1000).toFixed(n>=10000?0:1).replace(".",",")+"K":String(n);
function useAiLive(on=true,ms=4000){const [d,setD]=useState(null),[err,setErr]=useState("");
 useEffect(()=>{if(!on||!API_ON)return;let a=true,t=0;const tick=()=>api("GET","/api/me/ai-live").then(j=>{if(a){setD(j);setErr("")}}).catch(e=>a&&setErr(e.message)).finally(()=>{if(a)t=setTimeout(tick,document.hidden?ms*4:ms)});tick();return()=>{a=false;clearTimeout(t)}},[on]);return {d,err}}
function AiLivePanel({compact=false}){
 const {d,err}=useAiLive(true);
 if(err)return html`<p class="kok-mute">${err}</p>`;if(!d)return html`<p class="kok-mute">Canlı veriler yükleniyor…</p>`;
 const R=d.routing,S=d.spend,fx=S?.fx;
 const credFor=r=>{const c=(d.credits||[]).find(x=>x.kind===(r.kind==="update"?"build":r.kind)&&Math.abs(new Date(x.created.replace(" ","T")+"Z")-new Date(r.created.replace(" ","T")+"Z"))<120000);return c?c.credits:null};
 return html`<div class="ail">
  <div class="ail-top"><span class=${"ail-pill "+(R.direct?"ok":"")}><i></i>Ana: <b>${R.primary}</b>${R.direct?" · doğrudan":""}${R.cache?" · önbellek açık":""}</span><span class="ail-pill">Yedek: <b>${R.fallbacks.length?R.fallbacks.join(" → "):"yok"}</b></span></div>
  ${S&&html`<div class="ail-money">${[["Son 1 saat",S.hour.c],["Bugün",S.today.c],["Bu ay",S.month.c]].map(([l,v])=>html`<div key=${l}><small>${l}</small><b>${usdF(v)}</b><em>${tryF(v,fx)}</em></div>`)}<div><small>Önbellek tasarrufu (ay)</small><b class="ok">${usdF(S.cacheSaved)}</b><em>${tryF(S.cacheSaved,fx)}</em></div></div>`}
  <div class="ail-roles">${R.roles.map(r=>html`<div key=${r.id}><small>${r.label}</small><b title=${r.model||""}>${shortModel(r.model||"")||"—"}</b>${r.note&&!compact&&html`<em>${r.note}</em>`}</div>`)}</div>
  ${d.running.length>0&&html`<div class="ail-run">${d.running.map(j=>html`<div key=${j.id}><span class="ail-dot"></span><b>${AI_KIND[j.kind]||j.kind}</b><span>${shortModel(j.model||"")}</span><small>${j.secs} sn · ${kTok(Math.round(j.len/3.5))} token yazıldı</small></div>`)}</div>`}
  <div class="ail-t"><table><thead><tr><th>Zaman</th><th>İş</th><th>Model</th><th>Sağlayıcı</th><th title="Giriş / önbellekten / çıkış token">Token</th><th>${S?"Maliyet":"Kredi"}</th></tr></thead><tbody>
   ${d.recent.length?d.recent.slice(0,compact?6:15).map(r=>{const c=credFor(r);return html`<tr key=${r.id}><td>${new Date(r.created.replace(" ","T")+"Z").toLocaleTimeString("tr-TR",{hour:"2-digit",minute:"2-digit"})}</td><td>${AI_KIND[r.kind]||r.kind}</td><td title=${r.model}>${shortModel(r.model)}</td><td class=${r.served&&r.served!=="ana"?"warn":""}>${SERVED[r.served]||r.served||"ana"}</td><td>${kTok(r.input_t)}${r.cached_t?html` <span class="ok" title="önbellekten okunan">(${kTok(r.cached_t)} önb.)</span>`:""} → ${kTok(r.output_t)}</td><td>${S?usdF(r.cost):c!=null?c+" kr":"–"}</td></tr>`}):html`<tr><td colspan="6" class="kok-mute">Henüz istek yok. Stüdyo'da bir şey üret; burada anlık görünür.</td></tr>`}
  </tbody></table></div>
  ${S&&!compact&&S.byModel.length>0&&html`<div class="ail-bm"><small>Bu ay model bazında</small>${S.byModel.map(m=>html`<div key=${m.model+m.served}><span title=${m.model}>${shortModel(m.model)}${m.served&&m.served!=="ana"?html`<em> · ${SERVED[m.served]||m.served}</em>`:""}</span><i><u style=${{width:Math.max(3,m.cost/Math.max(...S.byModel.map(x=>x.cost||0),0.000001)*100)+"%"}}></u></i><b>${usdF(m.cost)}</b><small>${m.calls} istek</small></div>`)}</div>`}
 </div>`;
}
const ADMIN_ROLE_MODELS=[
 ["AI_MODEL","Ana Üretim Motoru (Stüdyo)","Varsayılan: antigravity/neon-orchestrator"],
 ["HELPER_MODEL","Plan, Yapılacaklar & Taslak Motoru","Örn. hızlı/ekonomik model veya 'off'"],
 ["COPILOT_MODEL","Sohbet ve Stüdyo Asistan Motoru","Boş bırakılırsa Ana Üretim Motoru kullanılır"],
 ["VISION_MODEL","Görsel ve Ekran İnceleme Motoru","Önizleme ve görsel analizi"],
 ["AGENT_MODEL","Ajan Merkezi ve Otomasyon Motoru","Zamanlanmış ve arka plan ajan görevleri"],
 ["DOT_TEXT_MODEL","Oti Asistan Metin Motoru","Oti metin ve özet akışı"],
 ["GIT_ADMIN_MODEL","Yönetim ve Core Agent Motoru","Sunucu, GitHub ve yönetim taramaları"]
];
function AdminRoleModels({state,onUpdate,setMessage}){
 const [drafts,setDrafts]=useState({});
 const [busyKey,setBusyKey]=useState("");
 const catalog=Array.isArray(state?.models)?state.models:[];
 const applyRole=async(name,value)=>{
  setBusyKey(name);
  try{
   const next=await api("PUT","/api/admin/ai",{name,value});
   onUpdate(next);
   setDrafts(d=>{const c={...d};delete c[name];return c});
   setMessage?.(`${name} güncellendi: ${value||"Neon Orkestra (Otomatik)"}`);
  }catch(e){setMessage?.(e.message||"Rol modeli güncellenemedi")}
  finally{setBusyKey("")}
 };
 return html`<div style=${{borderTop:"1px solid var(--bd)",paddingTop:14,marginTop:14}}>
  <div style=${{display:"flex",alignItems:"center",justifyContent:"space-between",gap:8,flexWrap:"wrap",marginBottom:8}}>
   <div>
    <b>Antigravity · Neon Orkestra & Arka Plan Rol Modelleri (Yalnız Yönetici)</b>
    <div style=${{color:"var(--mut)",fontSize:12.5}}>Kullanıcılar uygulama genelinde yalnız otomatik motoru görür; hangi görevin hangi arka plan modeline yönleneceğini buradan belirlersin.</div>
   </div>
   <button type="button" class="btn g s" disabled=${!!busyKey} onClick=${()=>applyRole("AI_MODEL","antigravity/neon-orchestrator")}>Ana Motoru Neon Orkestra Yap</button>
  </div>
  ${ADMIN_ROLE_MODELS.map(([name,label,hint])=>{
   const info=state?.fields?.find(f=>f.name===name);
   const current=info?.value||"";
   const val=Object.hasOwn(drafts,name)?drafts[name]:current;
   return html`<div key=${name} style=${{display:"flex",alignItems:"center",gap:8,flexWrap:"wrap",padding:"8px 0",borderTop:"1px solid var(--bd)"}}>
    <div style=${{minWidth:220,flex:"1 1 220px"}}>
     <b style=${{fontSize:13}}>${label}</b>
     <div style=${{color:"var(--mut)",fontSize:12}}>${name} · ${current?html`<code>${current}</code>`:"Neon Orkestra (Otomatik)"} · ${hint}</div>
    </div>
    <input class="in" list="gm-admin-role-models" style=${{flex:"1 1 200px",maxWidth:280}} aria-label=${label} value=${val} placeholder="antigravity/neon-orchestrator" onInput=${e=>setDrafts(d=>({...d,[name]:e.target.value}))}/>
    <button type="button" class="btn s" disabled=${busyKey===name} onClick=${()=>applyRole(name,String(val||"").trim())}>${busyKey===name?"…":"Kaydet"}</button>
    ${current&&html`<button type="button" class="btn g s" disabled=${busyKey===name} onClick=${()=>applyRole(name,"")}>Sıfırla</button>`}
   </div>`;
  })}
  <datalist id="gm-admin-role-models">
   <option value="antigravity/neon-orchestrator">Antigravity · Neon Orkestra (Otomatik)</option>
   ${catalog.map(m=>html`<option key=${m.id||m} value=${m.id||m}/>`)}
  </datalist>
 </div>`;
}
function AdminAI({toast}){
 const [state,setState]=useState(null),[vals,setVals]=useState({}),[busy,setBusy]=useState(""),[message,setMessage]=useState("");
 useEffect(()=>{api("GET","/api/admin/ai").then(setState).catch(e=>setMessage(e.message))},[]);
 const PROVIDERS_META=[
  ["GEMINI_API_KEY","gemini","Google Gemini API anahtarı (Birincil · Neon Orkestra)","AIza…","https://aistudio.google.com/apikey","Varsayılan Gopilot (Neon Orkestra) uygulama, web sitesi ve oyun üretimi öncelikle Gemini üzerinden çalışır."],
  ["OPENAI_API_KEY","openai","OpenAI API anahtarı (Yedek + Oti Ses ve Görsel)","sk-…","https://platform.openai.com/api-keys","Gemini yanıt vermezse otomatik devreye girer; ayrıca Oti gerçek zamanlı ses ve görsel stüdyo bu bağlantıyı kullanır."],
  ["OPENROUTER_API_KEY","openrouter","OpenRouter API anahtarı (İkincil Yedek)","sk-or-…","https://openrouter.ai/keys","Üst sağlayıcılar yoğun veya limitli olduğunda kesintisiz devam etmek için ikincil yedek olarak kullanılır."]
 ];
 async function save(name,key){
  if(busy)return;
  setBusy(name);
  try{
   setState(await api("PUT","/api/admin/ai",{name,value:key}));
   setVals(v=>({...v,[name]:""}));setMessage("Bağlantı ayarları güncellendi.");
   dispatchEvent(new Event("gm:models"));
  }catch(e){setMessage(e.message)}finally{setBusy("")}
 }
 async function test(target){
  if(busy)return;
  setBusy("test:"+target);
  try{
   const r=await api("POST","/api/admin/ai/test",{target});
   setMessage(r.ok?(r.label||r.provider||target)+" · yanıt alındı · "+r.model+" · "+r.ms+" ms":r.message||"Bağlantı kurulamadı.");
  }catch(e){setMessage(e.message)}finally{setBusy("")}
 }
 return html`<section class="box ai-card"><h1>Yapay zekâ sağlayıcıları · Gopilot (Neon Orkestra) ${window.GitmappInfoHelp?.render?.("yapay-zeka",{compact:true})}</h1>
  <p>${state?.note||""}</p>
  <p>Etkin sıra: <b>${state?.activeProviders?.length?state.activeProviders.join(" → "):"Henüz tanımlı değil"}</b> · Birincil test:</p>
  <div style=${{display:"flex",gap:8,flexWrap:"wrap",marginBottom:12}}>
   <button type="button" class="btn g s" disabled=${!!busy||!state} onClick=${()=>test("primary")}>Birincil bağlantıyı dene</button>
  </div>
  ${PROVIDERS_META.map(([name,target,label,placeholder,keyUrl,desc])=>{
   const info=state?.fields?.find(f=>f.name===name);
   const val=vals[name]||"";
   return html`<div key=${name} style=${{borderTop:"1px solid var(--bd)",paddingTop:12,marginTop:12}}>
    <div style=${{display:"flex",alignItems:"center",gap:8,flexWrap:"wrap"}}>
     <b>${label}</b>
     <a href=${keyUrl} target="_blank" rel="noopener noreferrer" style=${{fontSize:12,display:"inline-flex",alignItems:"center",minHeight:36,marginLeft:"auto"}}>API anahtarı al ↗</a>
    </div>
    <p style=${{fontSize:12,color:"var(--mut)",margin:"4px 0"}}>${desc}</p>
    <p style=${{fontSize:12}}>${info?.set?"Anahtar •••• "+info.last4:"Tanımlı değil"} ${info?.source==="panel"?"· Yönetim paneli":info?.source==="sunucu"?"· Sunucu ortamı":""}</p>
    <label>${label}<input type="password" class="in" aria-label=${label} placeholder=${placeholder} autoComplete="off" value=${val} onInput=${e=>setVals(v=>({...v,[name]:e.target.value}))}/></label>
    <div style=${{display:"flex",gap:8,flexWrap:"wrap",marginTop:8}}>
     <button type="button" class="btn s" disabled=${!!busy||!val.trim()||!state} onClick=${()=>save(name,val.trim())}>Kaydet</button>
     <button type="button" class="btn g s" disabled=${!!busy||!state||!info?.set} onClick=${()=>test(target)}>Dene</button>
     ${info?.source==="panel"&&html`<button type="button" class="btn g s" disabled=${!!busy} onClick=${()=>{if(confirm("Paneldeki anahtar kaldırılsın mı? Sunucuda tanımlı anahtar varsa o kullanılacak."))save(name,"")}}>Anahtarı kaldır</button>`}
    </div>
   </div>`;
  })}
  <div style=${{borderTop:"1px solid var(--bd)",paddingTop:12,marginTop:12,display:"flex",alignItems:"center",justifyContent:"space-between",gap:12,flexWrap:"wrap"}}>
   <div style=${{minWidth:220,flex:1}}>
    <b>Gopilot menüsünde dil modellerini göster (Yönetim)</b>
    <p style=${{fontSize:12,color:"var(--mut)",margin:"4px 0 0"}}>Kapalıyken tüm kullanıcılar ve yönetim Gopilot menüsünde yalnız <b>Hız</b> ve <b>Çalışma şekli</b> (Planlama / Doğrudan uygula) bölümlerini görür. Açıldığında dil modeli seçici yalnız yönetici hesabında görünür; son kullanıcılar hiçbir zaman dil modeli adı görmez.</p>
   </div>
   <button type="button" class=${state?.showModels?"btn s":"btn g s"} disabled=${!!busy||!state} aria-pressed=${!!state?.showModels} onClick=${()=>save("COPILOT_SHOW_MODELS",state?.showModels?"0":"1")}>${state?.showModels?"Açık · Gizle":"Kapalı · Göster"}</button>
  </div>
  <${AdminRoleModels} state=${state} onUpdate=${setState} setMessage=${setMessage}/>
  <p role="status" style=${{marginTop:12}}>${message}</p><${AiLivePanel}/></section>`;
}
function AdminCosts({toast}){
 const currentMonth=new Date().toLocaleDateString("sv-SE",{timeZone:"Europe/Istanbul"}).slice(0,7);
 const [month,setMonth]=useState(currentMonth),[saving,setSaving]=useState(false);
 const request=useRemoteData("/api/admin/costs?month="+month);
 const data=request.data;
 const tl=n=>n==null?"—":n.toLocaleString("tr-TR",{style:"currency",currency:"TRY",maximumFractionDigits:4});
 const number=n=>n==null?"—":n.toLocaleString("tr-TR",{maximumFractionDigits:2});
 const [refreshing,setRefreshing]=useState(false);
 async function refreshAll(){setRefreshing(true);try{const j=await api("POST","/api/admin/costs/refresh-rates",{});request.refresh();toast(j.updated+" model fiyatı güncellendi"+(j.fx?" · 1 $ = ₺"+j.fx.toLocaleString("tr-TR",{maximumFractionDigits:2}):""))}catch(e){toast(e.message)}finally{setRefreshing(false)}}
 async function saveFx(e){e.preventDefault();const v=new FormData(e.currentTarget).get("usd_try");try{await api("PUT","/api/admin/costs/fx",{usd_try:v===""?null:Number(v)});request.refresh();toast(v===""?"Kur otomatik güncellenecek":"Kur kaydedildi")}catch(er){toast(er.message)}}
 async function save(e,section){
  e.preventDefault();if(saving)return;
  const values=Object.fromEntries(new FormData(e.currentTarget));
  for(const k of Object.keys(values))if(k!=="model"&&k!=="name"&&k!=="currency")values[k]=values[k]===""?null:Number(values[k]);
  if(section==="integration")values.month=month;
  setSaving(true);
  try{await api("PUT","/api/admin/costs/"+section,values);request.refresh();toast("Kaydedildi")}
  catch(error){toast(error.message)}finally{setSaving(false)}
 }
 const field=(key,label,value,required=true,type="number")=>html`<label>${label}<input name=${key} type=${type} min="0" step="any" required=${required} defaultValue=${value??""}/></label>`;
 const submit=html`<button class="btn s" disabled=${saving}>Kaydet</button>`;
 if(!data)return html`<${LoadState} request=${request}/>`;
 const {settings,rows,integrations,rates,fx}=data;
 const missing=rows.filter(r=>r.provider==="gitmapp").reduce((s,r)=>s+r.missing,0);
 const hours=settings.balance!=null&&settings.weekly>0?settings.balance*168/settings.weekly:null;
 const unit=settings.pack_size>0?settings.pack_price/settings.pack_size:null;
 const suggestions=[];
 if(hours!=null&&hours<24)suggestions.push("Bakiye son bildirime göre bir günden az kullanım karşılıyor. Sağlayıcı bakiyesini kontrol edin.");
 if(settings.budget>0 && data.total>=settings.budget*(settings.warning_percent??80)/100)suggestions.push(data.total>=settings.budget?"Aylık bütçeye ulaşıldı. En yüksek gideri inceleyin.":"Bütçe uyarı eşiğine ulaşıldı. Kalan bütçeyi kontrol edin.");
 if(missing)suggestions.push(missing+" platform çağrısında tarife veya kullanım ayrıntısı eksik; toplama dahil edilemedi. “Fiyat ve kuru güncelle” ile tarifeler otomatik doldurulur.");
 const day=Number(new Date().toLocaleDateString("sv-SE",{timeZone:"Europe/Istanbul"}).slice(-2));
 const daysInMonth=new Date(Number(month.slice(0,4)),Number(month.slice(5)),0).getDate();
 const monthEstimate=data.integrations.reduce((sum,r)=>sum+r.cost,0)+(fx?rows.reduce((sum,r)=>sum+(r.cost??0),0)*fx:0)*daysInMonth/day;
 if(month===currentMonth&&settings.budget>0&&monthEstimate>settings.budget)suggestions.push("Kayıtlı entegrasyon giderleri ve bu ayki günlük model kullanım ortalamasıyla ay sonu tahmini "+tl(monthEstimate)+".");
 const top=rows.find(r=>r.cost>0);
 if(top)suggestions.push("En yüksek model gideri "+shortModel(top.model)+" / "+(AI_KIND[top.kind]||top.kind)+" işlemlerinde ("+usdF(top.cost)+(fx?" "+tryF(top.cost,fx):"")+").");
 return html`<section class="cost-panel"><div class="adm-row"><h1>API ve entegrasyon maliyetleri</h1><label>Dönem <input type="month" value=${month} onChange=${e=>e.target.value&&setMonth(e.target.value)}/></label><button class="btn g s" disabled=${refreshing} onClick=${refreshAll}><${Icon} n="refresh" s=${13}/> ${refreshing?"Güncelleniyor…":"Fiyat ve kuru güncelle"}</button></div>
 <div class="adm-stats">${[["Yapay zekâ API gideri",usdF(data.apiUsd)+" "+tryF(data.apiUsd,fx)],["Toplam gider (TL)",tl(data.total)],["Aylık bütçe",tl(settings.budget)],["Dolar kuru",fx?"₺"+fx.toLocaleString("tr-TR",{maximumFractionDigits:2})+(data.fxManual?" · elle":" · otomatik"):"—"],["Kullanılan Gitmapp kredisi",number(data.credits)]].map(([label,value])=>html`<div class="box" key=${label}><span>${label}</span><strong>${value}</strong></div>`)}</div>
 ${suggestions.length>0&&html`<div class="box"><h3>Öneriler</h3><ul>${suggestions.map(v=>html`<li key=${v}>${v}</li>`)}</ul></div>`}
 <div class="box"><h3>Model ve işlem kullanımı</h3><p>Gider, çağrı anındaki tarifeyle dolar olarak hesaplanır (sağlayıcılar dolarla faturalar); TL karşılığı güncel kurla gösterilir. Önbellekten okunan token çok daha ucuzdur. Kullanıcı anahtarıyla yapılan çağrıların ücreti kullanıcıya aittir.</p>
 ${rows.length?html`<div class="adm-table"><table><thead><tr>${["Sağlayıcı","Model","İşlem","Çağrı","Token","Önbellekten","Gider"].map(x=>html`<th>${x}</th>`)}</tr></thead><tbody>${rows.map(r=>html`<tr><td>${r.provider==="gitmapp"?(r.served&&r.served!=="ana"?(SERVED[r.served]||r.served):"Platform (ana)"):r.provider+" · kullanıcı anahtarı"}</td><td title=${r.model}>${shortModel(r.model)}</td><td>${AI_KIND[r.kind]||r.kind}</td><td>${r.calls}</td><td>${number(r.tokens)}</td><td>${number(r.cached)}</td><td>${usdF(r.cost)}<br/><small>${tryF(r.cost,fx)}</small></td></tr>`)}</tbody></table></div>`:html`<p>Bu ay için model çağrısı kaydedilmedi.</p>`}</div>
 <div class="box"><h3>Entegrasyon giderleri</h3><p>Dönemin toplam miktarını ve TL birim ücretini girin. Aynı ay ve adla kaydetmek mevcut tutarı günceller. Model tablosuna dahil olan giderleri tekrar girmeyin.</p>
 ${integrations.map(r=>html`<p>${r.name} · ${number(r.quantity)} × ${tl(r.unit)} = <b>${tl(r.cost)}</b></p>`)}
 <form onSubmit=${e=>save(e,"integration")}>${field("name","Entegrasyon adı","",true,"text")}${field("quantity","Miktar")}${field("unit","Birim ücret (TL)")}${submit}</form></div>
 <div class="box"><h3>Model tarifeleri</h3><p>Bir milyon token başına fiyat. Kullanılan modellerin fiyatları her gün otomatik güncellenir (sağlayıcı liste fiyatı). Elle girdiğin tarife otomatik olanın önüne geçer.</p>
 ${rates.map(r=>{const f=v=>r.currency==="USD"?usdF(v):tl(v);return html`<p key=${r.model}>${shortModel(r.model)} · Giriş ${f(r.input)} · Çıkış ${f(r.output)} · Önbellek ${f(r.cached)} <small class=${"ai-src "+(r.source==="otomatik"?"sunucu":"panel")}>${r.source==="otomatik"?"otomatik":"elle"}</small></p>`})}
 <form onSubmit=${e=>save(e,"rate")}>${field("model","Model kimliği","",true,"text")}${field("input","Giriş")}${field("output","Çıkış")}${field("cached","Önbellek")}<label>Para birimi<select name="currency" defaultValue="USD"><option value="USD">USD ($)</option><option value="TRY">TL (₺)</option></select></label>${submit}</form></div>
 <div class="box"><h3>Dolar kuru</h3><p>API giderleri dolar olarak tutulur; TL karşılığı ve bütçe karşılaştırması bu kurla yapılır. Boş bırakırsan kur günde iki kez otomatik güncellenir.</p>
 <form onSubmit=${saveFx}><label>1 $ = ₺<input name="usd_try" type="number" min="1" step="any" defaultValue=${data.fxManual?fx:""} placeholder=${fx?String(fx):"otomatik"}/></label>${submit}</form></div>
 <div class="box"><h3>Bütçe ve sağlayıcı bakiyesi</h3><p>Son manuel bildirim: ${settings.updated?settings.updated+" UTC":"Henüz girilmedi"}. Bakiye ve paket bilgileri tüm dönemler için son bildirimi gösterir.</p>
 <form onSubmit=${e=>save(e,"settings")}>${[["budget","Aylık bütçe (TL)"],["warning_percent","Bütçe uyarı eşiği (%)"],["balance","Kalan sağlayıcı bakiyesi"],["weekly","Son 7 gün kullanılan kredi"],["pack_price","Ödenen paket tutarı (TL)"],["pack_size","Paketteki kredi"]].map(([k,l])=>field(k,l,settings[k]??(k==="warning_percent"?80:""),false))}${submit}</form>
 <p>Bildirim anındaki tahmini bakiye süresi: ${hours==null?"—":number(hours)+" saat"} · Kredi birim maliyeti: ${tl(unit)} · Son 7 gün kredi maliyeti: ${tl(unit!=null&&settings.weekly!=null?unit*settings.weekly:null)}</p></div></section>`;
}
function AdminPager({page,total,go}){
 if(total<=30&&page===1)return null;
 return html`<div class="adm-row"><button class="btn g s" disabled=${page===1} onClick=${()=>go(page-1)}>Önceki</button><span>${page}. sayfa · ${total} kayıt</span><button class="btn g s" disabled=${page*30>=total} onClick=${()=>go(page+1)}>Sonraki</button></div>`;
}
function AdminDirectory({kind,status,onStatus,toast}){
 const users=kind==="users", title=users?"Kullanıcılar":"Projeler";
 const [query,setQuery]=useState(""),[page,setPage]=useState(1),[credit,setCredit]=useState(null);
 const [saving,setSaving]=useState(false),[error,setError]=useState("");
 const request=useRemoteData("/api/admin/"+kind+"?page="+page+"&q="+encodeURIComponent(query)+(users?"":"&status="+status));
 async function visibility(project){
  if(saving)return;setSaving(true);setError("");
  try{await api("PATCH","/api/admin/projects/"+encodeURIComponent(project.id),{listed:!project.listed});request.refresh();toast("Mağaza görünürlüğü güncellendi")}catch(e){setError(e.message)}finally{setSaving(false)}
 }
 return html`<section><h1>${title}</h1><input class="in adm-search" type="search" aria-label=${title+" içinde ara"} placeholder=${users?"Ad veya e-posta ara":"Proje veya sahip e-postası ara"} value=${query} onInput=${e=>{setQuery(e.target.value);setPage(1);setCredit(null)}}/>
 ${!users&&html`<label>Proje durumu <select class="in" value=${status} onChange=${e=>{onStatus(e.target.value);setPage(1)}}><option value="">Tümü</option><option value="draft">Taslak</option><option value="published">Yayında</option></select></label>`}
 ${error&&html`<p role="alert">${error}</p>`}
 ${credit&&html`<${CreditAdmin} key=${credit} selected=${credit} toast=${toast} done=${()=>{setCredit(null);request.refresh()}} close=${()=>setCredit(null)}/>`}
 ${request.data?html`${request.data.rows.length?html`<div class=${users?"adm-table adm-users":"adm-table"}><table><thead><tr>${(users?["Hesap","Rol","Kredi",""]:["Proje","Sahip","Durum","Son düzenleme","Mağaza"]).map((s,i)=>html`<th key=${i}>${s}</th>`)}</tr></thead><tbody>
 ${request.data.rows.map(r=>html`<tr key=${r.id}>${users?html`<td class="adm-u-acc"><b>${r.name||r.email}</b><small>${r.email}</small></td><td class="adm-u-role" data-label="Rol"><span class=${r.admin?"adm-role is-admin":"adm-role"}>${r.admin?"Yönetici":"Kullanıcı"}</span></td><td class="adm-u-credit" data-label="Kredi">${r.credits??0}</td><td class="adm-u-act"><button class="btn g s" onClick=${()=>setCredit(r.email)}>Kredi yükle</button></td>`:html`<td>${r.url?html`<a href=${r.url} target="_blank" rel="noopener noreferrer">${r.title} ↗</a>`:r.title}</td><td>${r.owner}</td><td>${r.status==="published"?"Yayında":"Taslak"}${r.listed?" · Mağazada":""}</td><td>${r.updated?.slice(0,10)}</td><td>${r.status==="published"?html`<button class="btn g s" disabled=${saving} onClick=${()=>visibility(r)}>${r.listed?"Mağazadan gizle":"Mağazada göster"}</button>`:"—"}</td>`}</tr>`)}</tbody></table></div>`:html`<p class="empty">Kayıt bulunamadı.</p>`}<${AdminPager} page=${page} total=${request.data.total} go=${setPage}/>`:html`<${LoadState} request=${request}/>`}</section>`;
}
function AdminOrders({toast,onChange}){
 const [open,setOpen]=useState(null),[live,setLive]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const [page,setPage]=useState(1),[query,setQuery]=useState("");
 const request=useRemoteData("/api/admin/orders?page="+page+"&q="+encodeURIComponent(query));
 async function change(id,patch){
  if(busy)return;
  setBusy(true);setError("");
  try{
   await api(patch?"PATCH":"DELETE","/api/admin/orders/"+encodeURIComponent(id),patch||undefined);
   if(!patch){setOpen(null);if(request.data.orders.length===1&&page>1)setPage(page-1)}
   request.refresh();onChange();toast(patch?"Sipariş güncellendi":"Sipariş silindi");
  }catch(e){setError(e.message)}finally{setBusy(false)}
 }
 async function cmd(o){const t=`Gitmapsite siparişi ${o.id} — "${o.brand}" uygulamasını yap:
1) ${o.repo?o.repo.html_url+" deposunu klonla":"Bu ihtiyaca uygun MIT/Apache lisanslı hazır projeyi bul: "+o.idea}.
2) Güvenlik testinden geçir, bağımlılıkları güncelle, Türkçeleştir.
3) Marka: ${o.brand}, slogan "${o.slogan||""}", ana renk ${o.color}, sektör ${o.sector||"-"}.
4) Müşteri isteği: ${o.idea}${o.note?" | Ek: "+o.note:""}
5) AI eklentileri: ${o.ai.length?o.ai.map(id=>(AI_ADDONS.find(a=>a.id===id)?.name||id)).join(", ")+" (OpenAI API ile)":"yok"}.
6) Yayın: ${o.domain||"geçici alt alan adı"} · Hostinger ${o.hosting==="biz"?"(bizim ajans hesabımız)":"(müşterinin hesabı)"} · SSL.
7) Mobil: ${o.mobile==="yok"?"yok":o.mobile==="ikisi"?"Capacitor ile Android + iOS derlemesi":"Capacitor ile Android derlemesi"}.
Bitince canlı URL'yi ver ve sipariş durumunu güncelle.`;try{await navigator.clipboard.writeText(t);toast("Geliştirme komutu kopyalandı")}catch(e){toast("Kopyalanamadı")}}
 const search=html`<input class="in adm-search" type="search" aria-label="Sipariş ara" placeholder="Sipariş no, marka veya müşteri ara" value=${query} onInput=${e=>{setQuery(e.target.value);setPage(1);setOpen(null)}}/>`;
 const {orders,stats}=request.data||{};
 return html`<div><h1>Siparişler</h1><p class="sub">Müşteri talepleri ve teslimat süreci.</p>${search}
  ${!request.data?html`<${LoadState} request=${request}/>`:html`
  <div class="stat">${[[stats.total,"Toplam talep"],[stats.pending,"Yeni talep"],[tl(stats.revenue),"Tahsil edilen kurulum"],[tl(stats.monthly),"Aylık tekrarlayan gelir"]].map(([v,n])=>html`<div class="st" key=${n}><b>${v}</b><span>${n}</span></div>`)}</div>
  ${error&&html`<p role="alert">${error}</p>`}${!orders.length?html`<p class="empty">Sipariş bulunamadı.</p>`:
  html`<div class="adm-table"><table><thead><tr><th>Sipariş</th><th>Müşteri</th><th>Paket</th><th>Tutar</th><th>Durum</th><th></th></tr></thead><tbody>${orders.map(o=>html`<tr key=${o.id}>
   <td><b>${o.brand}</b><div style=${{color:"var(--mut)",fontSize:11}}>${o.id} · ${new Date(o.created).toLocaleDateString("tr-TR")}</div></td>
   <td>${o.name}<div style=${{color:"var(--mut)",fontSize:11}}>${o.phone} ${o.email}</div></td>
   <td>${(TIERS[o.tier]?.name||"Belirtilmedi")}${o.mobile&&o.mobile!=="yok"?" + 📱":""}${o.ai.length?" · "+o.ai.length+" AI":""}</td>
   <td>${tl(o.total)}<div style=${{color:"var(--mut)",fontSize:11}}>${tl(o.monthly)}/ay</div></td>
   <td><select class="in" aria-label=${o.id+" durumu"} disabled=${busy} value=${o.status} onChange=${e=>change(o.id,{status:e.target.value})}>${[...ORDER_ST,"İptal"].map(s=>html`<option>${s}</option>`)}</select></td>
   <td style=${{whiteSpace:"nowrap"}}><button class="btn g s" onClick=${()=>{setOpen(open===o.id?null:o.id);setLive(o.live||"");setError("")}}>Detay</button> <button class="btn s" onClick=${()=>cmd(o)}>Geliştirme komutu</button></td></tr>
   ${open===o.id&&html`<tr><td colspan="6"><pre class="cmd">${orderText(o)}</pre><div style=${{display:"flex",gap:8,alignItems:"center"}}>Canlı URL: <input class="in" style=${{flex:1}} aria-label="Canlı URL" value=${live} onInput=${e=>setLive(e.target.value)} placeholder="https://…"/><button class="btn s" disabled=${busy||live===(o.live||"")} onClick=${()=>change(o.id,{live})}>Adresi kaydet</button>${o.phone&&html`<a class="btn g s" target="_blank" href=${"https://wa.me/"+(o.phone.replace(/\D/g,"").replace(/^0/,"90"))}>WhatsApp'tan yaz ↗</a>`}<button class="btn g s" disabled=${busy} onClick=${()=>{if(confirm(o.id+" numaralı sipariş silinsin mi?"))change(o.id,null)}}>Sil</button></div></td></tr>`}`)}</tbody></table></div>`}<${AdminPager} page=${page} total=${request.data.total} go=${setPage}/>`}</div>`;
}

const SOURCES=[
 ["Hostinger Partner Programı","https://www.hostinger.com/partner-program"],["Partner Programı şartları","https://www.hostinger.com/support/hostinger-partner-program/"],["Ajans ortaklarına tekrarlayan komisyon","https://www.hostinger.com/changelog/recurring-commissions-now-available-for-agency-partners"],["Hostinger API","https://developers.hostinger.com/"],["OpenAI API","https://platform.openai.com/docs"],
 ["Apple 4.2.6 tartışması (Apple Forum)","https://developer.apple.com/forums/thread/840982"],["Apple 4.3 spam reddi örneği","https://developer.apple.com/forums/thread/822686"],["Apple düşük kaliteli uygulama kuralı (Haziran 2026)","https://macrumors.com/2026/06/09/app-store-guidelines-low-quality-apps/"],["Google Play ücretleri","https://support.google.com/googleplay/android-developer/answer/112622?hl=en"],
 ["Capacitor ile web→mobil","https://capawesome.io/blog/11-steps-to-get-your-web-app-on-the-app-store/"],["AGPL yükümlülükleri (FOSSA)","https://fossa.com/blog/open-source-software-licenses-101-agpl-license/"],["PayTR / iyzico karşılaştırma","https://quasa.io/tr/media/iyzico-mu-paytr-mi-dusuk-oran-paranin-hesaba-gecisini-geciktirebilir"],["Lovable fiyatları","https://allaboutcookies.org/lovable-pricing"],["Base44 fiyatları","https://allaboutcookies.org/base44-pricing"]
];
function Strategy(){
 const P=getPrices();
 const [c,setC]=useState(LS.get("calc",{site:6,is:4,platform:1,mobil:2,bakim:20,hosting:15,ai:8,ref:10,refAvg:600,payFee:2.19,aiCost:35,hostCost:90,devCost:0})||{});
 const s=(k,v)=>{const n={...c,[k]:+v||0};setC(n);LS.set("calc",n)};
 const setup=c.site*P.site+c.is*P.is+c.platform*P.platform+c.mobil*P.mobil;
 const recur=c.bakim*P.bakim+c.hosting*P.hosting+c.ai*P.ai;
 const ref=c.ref*c.refAvg;
 const gross=setup+recur+ref;
 const cost=(setup+recur)*c.payFee/100+c.ai*P.ai*c.aiCost/100+c.hosting*c.hostCost+c.devCost;
 const net=gross-cost;
 const N=(k,l,suf)=>html`<label style=${{display:"flex",alignItems:"center",gap:8,margin:"4px 0"}}><span style=${{flex:1,fontSize:13}}>${iconLabel(l)}</span><input class="in" type="number" min="0" style=${{width:90}} value=${c[k]} onInput=${e=>s(k,e.target.value)}/>${suf?html`<span style=${{width:34,color:"var(--mut)",fontSize:12}}>${suf}</span>`:html`<span style=${{width:34}}></span>`}</label>`;
 const ROAD=[["Faz 1 · Bugün (v2.0)","Uygulama Dünyası vitrini, lisans filtresi, teklif sihirbazı, sipariş takibi, WhatsApp'a talep iletimi; gitmapp.com (Hostinger VPS) üzerinde yayında","Tamamlandı"],["Faz 2 · Altyapı","Supabase ile kullanıcı hesabı ve ortak sipariş veritabanı, PayTR ödeme, Hostinger API ile alan adı sorgulama ve site kurulumu (API anahtarı sunucuda)","Sıradaki"],["Faz 3 · Otomatik üretim","GitHub fork → özelleştirme → otomatik derleme → Hostinger'a yayın hattı; Capacitor ile Android/iOS paketleme","Planlandı"],["Faz 4 · Pazar yeri","Geliştiricilerin özelleştirdiği uygulamaları satabildiği vitrin (satış başına komisyon), müşteri paneli, AI kullanım faturası","Planlandı"],["Tasarım A1 · Konumlu ekleme", "Tuvalde bölümler arasına “+” çizgisi ve “Buraya ekle”: başlık, metin, görsel, video, düğme, galeri, SSS, iletişim formu", "Sıradaki"],["Tasarım A2 · Yerinde metin ve çoklu seçim", "Metne çift tıklayıp kredisiz düzenle; birden çok öğeyi seçip tek istekle değiştir; yinele ve önce/sonra karşılaştırması", "Planlandı"],["Tasarım A3 · Palet, şablon bölümü, elementler", "Düzenlerken palet/tema uygula (kontrast uyarısıyla), şablonlardan bölüm ve element kitaplığından parça ekle", "Planlandı"],["Tasarım A4 · Görsel, video ve eklentiler", "Seçili görseli/videoyu değiştir veya üret; WhatsApp, rezervasyon, harita, ödeme bağlantısı gibi eklentiler", "Planlandı"],["Tasarım A5 · Çıktı paneli ve bağlantılar", "Sohbetin yanında Önizleme · Tasarım · Kod · Bağlantı paneli; açılmayan sitelerde güvenli okuma görünümü ve “referans al”", "Planlandı"],["Tasarım A6 · Komutla düzenleme", "Seçim varken sohbet isteği yalnız seçime gider; /ekle, /palet, /şablon, /video kısa komutları", "Planlandı"]];
 return html`<div><h1>İş Planı & Araştırma</h1><p class="sub">Sistemin nasıl kurulacağı, gelir kalemleri, riskler ve yol haritası. Kasım 2026 araştırması.</p>
  <h2>💰 Gelir hesaplayıcı (aylık)</h2>
  <div style=${{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(300px,1fr))",gap:14}}>
   <div class="box" style=${{margin:0}}><b>Satış adetleri</b>${N("site","⚡ Hızlı Site satışı")}${N("is","💼 İş Uygulaması satışı")}${N("platform","🏗️ Gelişmiş Platform satışı")}${N("mobil","📱 Mobil paket satışı")}${N("bakim","🛠️ Aktif bakım abonesi")}${N("hosting","🌐 Bizde barındırılan site")}${N("ai","🤖 Aktif AI eklentisi")}${N("ref","🔗 Hostinger referans satışı")}${N("refAvg","   Ortalama referans komisyonu","₺")}</div>
   <div class="box" style=${{margin:0}}><b>Maliyetler</b>${N("payFee","Ödeme komisyonu (PayTR)","%")}${N("aiCost","AI eklentisi model maliyeti","%")}${N("hostCost","Site başı hosting maliyeti","₺")}${N("devCost","Sabit gider (yazılımcı, reklam vb.)","₺")}
    <table style=${{marginTop:10}}><tbody><tr><td>Kurulum gelirleri</td><td>${tl(setup)}</td></tr><tr><td>Tekrarlayan gelir</td><td>${tl(recur)}</td></tr><tr><td>Hostinger komisyonu</td><td>${tl(ref)}</td></tr><tr><td><b>Brüt</b></td><td><b>${tl(gross)}</b></td></tr><tr><td>Maliyetler</td><td>−${tl(cost)}</td></tr><tr><td><b style=${{color:"var(--ok)"}}>Net (vergi öncesi)</b></td><td><b style=${{color:"var(--ok)",fontSize:18}}>${tl(net)}</b></td></tr><tr><td>Yıllık tekrarlayan gelir</td><td>${tl(recur*12)}</td></tr></tbody></table></div></div>
  <p style=${{color:"var(--mut)",fontSize:12}}>Fiyatlar Ayarlar'daki paket fiyatlarından gelir. Hesaplayıcı tahmindir; vergi, iade ve kur farkı dahil değildir.</p>
  <h2><${Icon} n="compass" s=${16}/> Temel bulgular</h2>
  <div class="grid" style=${{gridTemplateColumns:"repeat(auto-fill,minmax(320px,1fr))"}}>
   <div class="box" style=${{margin:0,lineHeight:1.65}}><b><${Icon} n="globe" s=${16}/> Hostinger ortaklığı</b><ul style=${{paddingLeft:18,margin:"6px 0"}}><li><b>Ajans Partner Programı:</b> yeni referanslarda %20, yenileme/çapraz satışta %10 tekrarlayan komisyon; Ajans Hosting'de %20 indirim, partner rozeti, ajans dizininde listelenme</li><li><b>Şart:</b> Hostinger'da en az 10 site barındırmak ve kurumsal e-posta</li><li><b>Affiliate programı:</b> tek seferlik, daha yüksek oranlı komisyon (üçüncü taraf kaynaklara göre %40–60)</li><li><b>Hostinger API:</b> alan adı sorgulama, DNS, hosting, VPS uç noktaları; otomatik kurulum için temel</li></ul></div>
   <div class="box" style=${{margin:0,lineHeight:1.65}}><b><${Icon} n="phone" s=${16}/> App Store & Google Play</b><ul style=${{paddingLeft:18,margin:"6px 0"}}><li><b>Apple 4.2.6:</b> şablon/üretici servislerle yapılan uygulamalar içerik sahibinin kendi geliştirici hesabından gönderilmeli → her müşteri kendi hesabını açar, biz ekibine eklenip hazırlarız</li><li><b>Apple 4.3:</b> aynı kodun yeniden paketlenmiş kopyaları spam sayılıyor; Haziran 2026'da düşük emekli uygulamalara karşı kural sıkılaştı → her uygulama gerçekten özelleştirilmeli</li><li><b>Ücretler:</b> Apple 99 $/yıl, Google 25 $ tek sefer; satış komisyonu küçük işletmeler için genelde %15</li><li><b>Teknik yol:</b> Capacitor ile web uygulamasından Android/iOS derlemesi</li></ul></div>
   <div class="box" style=${{margin:0,lineHeight:1.65}}><b><${Icon} n="scale" s=${16}/> Açık kaynak lisansları</b><ul style=${{paddingLeft:18,margin:"6px 0"}}><li><b>MIT / Apache / BSD:</b> kapalı kaynak ticari satış serbest, telif bildirimi korunur → vitrinin ana kaynağı</li><li><b>AGPL:</b> değiştirilip internetten sunulursa kaynak kodu kullanıcılara açılmalı → müşteriye açıkça söylenmeli</li><li><b>Lisanssız / BSL / Commons Clause:</b> ticari kullanım yasak veya kısıtlı → vitrinde satılmaz</li></ul></div>
   <div class="box" style=${{margin:0,lineHeight:1.65}}><b><${Icon} n="target" s=${16}/> Rakipler ve konum</b><ul style=${{paddingLeft:18,margin:"6px 0"}}><li>Lovable, Base44, Bolt gibi AI üreticiler aylık 20–25 $'dan başlıyor, ama kullanıcının kendisinin uğraşmasını bekliyor</li><li><b>Farkımız:</b> Türkçe, anahtar teslim hizmet; hazır ve test edilmiş kod; alan adı, sunucu ve mağazaya kadar teslim; yerel ödeme</li></ul></div>
   <div class="box" style=${{margin:0,lineHeight:1.65}}><b><${Icon} n="card" s=${16}/> Ödeme altyapısı</b><ul style=${{paddingLeft:18,margin:"6px 0"}}><li><b>PayTR:</b> %2,19'dan başlayan komisyon, 7 gün valör (işletmeye özel oran)</li><li><b>iyzico:</b> %4,29 + işlem başına 0,25 TL (aylık 20.000 TL üzeri satış için yayımlanan tarife); abonelik ve pazar yeri araçları güçlü</li><li>Öneri: PayTR ile başla, pazar yeri aşamasında iyzico ekle</li></ul></div>
   <div class="box" style=${{margin:0,lineHeight:1.65}}><b>⚠️ Riskler</b><ul style=${{paddingLeft:18,margin:"6px 0"}}><li><b>İndirme başına gelir paylaşımı:</b> uygulama müşterinin hesabında olduğu için mağaza ödemesi müşteriye gider; bizim payımız ancak sözleşmeyle alınır → sabit ücret + aylık hizmet modeli daha güvenli</li><li>Hostinger partner rozeti onaydan önce kullanılmamalı</li><li>Yapay zekâ maliyeti kontrolsüz büyüyebilir → kullanım limiti şart</li><li>Kişisel veri: KVKK aydınlatma metni ve veri işleme sözleşmesi gerekir</li></ul></div>
  </div>
  <h2><${Icon} n="map" s=${16}/> Yol haritası</h2>
  ${ROAD.map(([t,d,st])=>html`<div class="row"><span class=${"dot "+(st==="Tamamlandı"?"d-ok":st==="Sıradaki"?"d-warn":"d-info")}>${st==="Tamamlandı"?"✓":st==="Sıradaki"?"→":"·"}</span><div><b>${t}</b> <span class="tag">${st}</span><div style=${{color:"var(--mut)"}}>${d}</div></div></div>`)}
  <h2><${Icon} n="books" s=${16}/> Kaynaklar</h2><div class="strategy-sources" style=${{columns:"2 280px",fontSize:13,lineHeight:1.9}}>${SOURCES.map(([t,u])=>html`<div><a href=${u} target="_blank">${t} ↗</a></div>`)}</div>
 </div>`;
}

function SettingsEditor({toast,config}){
 if(!config.data)return html`<div><h1>Ayarlar</h1><${LoadState} request=${config}/></div>`;
 return html`<${Settings2} toast=${toast} initial=${siteSettings||config.data}/>`;
}
/* ---------- v5.74 Şablon maliyet tablosu: gerçek model fiyatı × şablon boyutu × kullanıcıdan alınan kredi ---------- */
let PLATFORM_MODELS=null;
const TPL_EDITS=3; // tipik özelleştirme: 3 değişiklik isteği
function tplQuote(t){const P=PLATFORM_MODELS;const def=P?.platform?.find(m=>m.id===P.default)||P?.platform?.find(m=>m.tier==="dengeli");const per=def?.credits||(P?.tiers||{}).dengeli||3;return {credits:per*TPL_EDITS,per,model:def?.id||""}}
function TemplateCostTable(){
 const live=useRemoteData("/api/me/ai-live"),bill=useRemoteData("/api/billing");
 const [sizes,setSizes]=useState({}),[sel,setSel]=useState(""),[q,setQ]=useState(""),[sort,setSort]=useState("marj");
 useEffect(()=>{let a=true;Promise.all(TEMPLATE_LIB.map(t=>fetch("templates/"+t.id+".html").then(r=>r.ok?r.text():"").then(x=>[t.id,x.length]).catch(()=>[t.id,0]))).then(r=>a&&setSizes(Object.fromEntries(r)));return()=>{a=false}},[]);
 const d=live.data;if(!d||!bill.data)return html`<section class="box tpl-cost"><h2>Şablon maliyetleri</h2><${LoadState} request=${!d?live:bill}/></section>`;
 const models=d.routing.models.filter(m=>m.rate);const fx=d.spend?.fx||null;const model=models.find(m=>m.id===(sel||d.routing.roles[0].model))||models[0];
 const packs=bill.data.packs||[];const tlPerCredit=packs.length?Math.min(...packs.map(p=>p.price/100/((p.credits||0)+(p.bonus||0)))):null;
 if(!model)return html`<section class="box tpl-cost"><h2>Şablon maliyetleri</h2><p class="sub">Model fiyatları henüz yok. Yönetim › API maliyetleri › “Fiyat ve kuru güncelle” ile otomatik doldurun.</p></section>`;
 const r=model.rate,usd=v=>(r.currency||"TRY")==="USD"?v:fx?v/fx:null;
 const SYS=9000; // sistem talimatı + beceri + tasarım dili (token)
 const rows=TEMPLATE_LIB.map(t=>{const bytes=sizes[t.id]||36000;const file=Math.round(bytes/3.6);const out=Math.min(Math.max(1200,Math.round(file*0.3)),8000);
  // 1. istek: sistem + dosya önbelleğe yazılır (girdi ×1,25); sonraki istekler önbellekten okur; değişikliklerde yalnızca değişen parçalar yazılır
  const first=((SYS+file)*r.input*1.25+out*r.output)/1e6, next=((SYS+file)*(r.cached??r.input*0.1)+800*r.input+out*r.output)/1e6;
  const costU=usd(first+next*(TPL_EDITS-1));const credits=model.credits*TPL_EDITS;const revTl=tlPerCredit!=null?credits*tlPerCredit:null;const costTl=costU!=null&&fx?costU*fx:null;
  const margin=revTl&&costTl!=null?Math.round((revTl-costTl)/revTl*100):null;
  return {t,kb:bytes/1024,file,costU,costTl,credits,revTl,margin,per:usd(next)}});
 const qq=q.trim().toLocaleLowerCase("tr");let list=rows.filter(x=>!qq||(x.t.name+" "+x.t.sector).toLocaleLowerCase("tr").includes(qq));
 list=[...list].sort((a,b)=>sort==="marj"?(a.margin??999)-(b.margin??999):sort==="boyut"?b.kb-a.kb:a.t.name.localeCompare(b.t.name,"tr"));
 const loss=rows.filter(x=>x.margin!=null&&x.margin<0).length,avg=rows.filter(x=>x.margin!=null);const avgM=avg.length?Math.round(avg.reduce((s,x)=>s+x.margin,0)/avg.length):null;
 const tl=v=>v==null?"—":v.toLocaleString("tr-TR",{style:"currency",currency:"TRY",maximumFractionDigits:2});
 return html`<section class="box tpl-cost"><h2>Şablon maliyetleri</h2>
  <p class="sub">Bir şablonu Stüdyo'da özelleştirmenin gerçek yapay zekâ maliyeti ile kullanıcıdan alınan kredinin karşılaştırması. Model fiyatları ve dolar kuru otomatik; şablon boyutu dosyadan ölçülür. Tipik özelleştirme = ${TPL_EDITS} değişiklik isteği (ilk istek dosyayı önbelleğe yazar, sonrakiler önbellekten okur, yalnızca değişen parçalar yazılır).</p>
  <div class="tpl-cost-top">
   <label>Model <select class="in" value=${model.id} onChange=${e=>setSel(e.target.value)}>${models.map(m=>html`<option key=${m.id} value=${m.id}>${shortModel(m.id)} · ${TIER_INFO[m.tier]?.l||m.tier} · ${m.credits} kredi</option>`)}</select></label>
   <div class="tpl-kpi"><small>Fiyat (1M token)</small><b>${(r.currency==="USD"?"$":"₺")+r.input} giriş · ${(r.currency==="USD"?"$":"₺")+r.output} çıkış</b><em>önbellekten ${(r.currency==="USD"?"$":"₺")+(r.cached??"—")}</em></div>
   <div class="tpl-kpi"><small>1 kredinin geliri</small><b>${tl(tlPerCredit)}</b><em>en ucuz paket üzerinden</em></div>
   <div class="tpl-kpi"><small>Ortalama marj</small><b class=${avgM!=null&&avgM<20?"bad":"ok"}>${avgM==null?"—":(avgM<0?"−%"+Math.abs(avgM):"%"+avgM)}</b><em>${loss?loss+" şablon zararda":"zarar eden şablon yok"}</em></div>
  </div>
  <div class="tpl-cost-f"><label class="skm-q"><${Icon} n="search" s=${14}/><input aria-label="Şablon ara" placeholder="Şablon ara" value=${q} onInput=${e=>setQ(e.target.value)}/></label>
   <div class="depo-filter">${[["marj","Marja göre"],["boyut","Boyuta göre"],["ad","Ada göre"]].map(([k,l])=>html`<button key=${k} class=${"chip"+(sort===k?" on":"")} onClick=${()=>setSort(k)}>${l}</button>`)}</div></div>
  <div class="adm-table"><table><thead><tr><th>Şablon</th><th>Boyut</th><th>İstek başı</th><th>Tipik özelleştirme</th><th>Alınan kredi</th><th>Marj</th></tr></thead><tbody>
   ${list.map(x=>html`<tr key=${x.t.id}><td><b>${x.t.name}</b><br/><small>${x.t.sector}</small></td><td>${x.kb.toFixed(0)} KB<br/><small>~${(x.file/1000).toFixed(1).replace(".",",")}K token</small></td><td>${usdF(x.per)}</td><td>${usdF(x.costU)}<br/><small>${tl(x.costTl)}</small></td><td>${x.credits} kredi<br/><small>${tl(x.revTl)}</small></td><td><span class=${"tpl-m "+(x.margin==null?"":x.margin<0?"bad":x.margin<30?"mid":"ok")}>${x.margin==null?"—":(x.margin<0?"−%"+Math.abs(x.margin):"%"+x.margin)}</span></td></tr>`)}
  </tbody></table></div>
  ${!fx&&html`<p class="sub">Dolar kuru yok; TL karşılıkları için Yönetim › API maliyetleri › “Fiyat ve kuru güncelle”.</p>`}
 </section>`;
}
function TemplatePricingEditor({initial,save,busy}){
 const [pricing,setPricing]=useState(initial),[id,setId]=useState(TEMPLATE_LIB[0].id);
 const [estimate,setEstimate]=useState(()=>initial?.estimates?.[id]||{});
 const number=v=>v===""||v==null?null:Number(v);
 const field=(name,label,value,step,max,onInput)=>html`<label key=${name}>${label}<input class="in" name=${name} type="number" min="0" max=${max} step=${step} required value=${value??""} onInput=${onInput}/></label>`;
 const [rates,setRates]=useState(initial?.rates||{});
 const persist=async body=>{const settings=await save({templatePricing:body});if(settings)setPricing(settings.templatePricing)};
 const quote=null;
 return html`<section class="box tpl-price-editor"><h2>Şablon token fiyatlandırması</h2>
  <p>Şablon detaylarındaki tahmin, beklenen giriş ve çıkış tokenlarıyla bu tarifeden otomatik hesaplanır.</p>
  <form onSubmit=${e=>{e.preventDefault();persist({rates:{input:number(rates.input),output:number(rates.output)}})}}>
   ${[["input","1 milyon giriş tokenı (TL)"],["output","1 milyon çıkış tokenı (TL)"]].map(([key,label])=>field(key,label,rates[key],"0.0001",1000000,e=>setRates({...rates,[key]:e.target.value})))}
   <button class="btn" disabled=${busy}>Tarifeyi kaydet</button>
  </form>
  <form onSubmit=${e=>{e.preventDefault();persist({id,estimate:{input:number(estimate.input),output:number(estimate.output)}})}}>
   <label>Şablon <select class="in" aria-label="Şablon" value=${id} onChange=${e=>{const next=e.target.value;setId(next);setEstimate(pricing?.estimates?.[next]||{})}}>${TEMPLATE_LIB.map(t=>html`<option key=${t.id} value=${t.id}>${t.name}</option>`)}</select></label>
   ${[["input","Tahmini giriş tokenı"],["output","Tahmini çıkış tokenı"]].map(([key,label])=>field(key,label,estimate[key],1,10000000,e=>setEstimate({...estimate,[key]:e.target.value})))}
   <button class="btn" disabled=${busy}>Tahmini kaydet</button>
   <button type="button" class="btn g" disabled=${busy||!pricing?.estimates?.[id]} onClick=${async()=>{const settings=await save({templatePricing:{id,estimate:null}});if(settings){setPricing(settings.templatePricing);setEstimate({})}}}>Tahmini kaldır</button>
  </form>
  <p aria-live="polite">${quote?"Yayımlanan tahmin · "+tplMoney.format(quote.total):"Bu şablon için fiyat tahmini yayımlanmıyor."}</p>
 </section>`;
}
function Settings2({toast,initial}){
 const [t,setT]=useState(LS.get("token",""));
 const [S,setS]=useState(()=>initial.business||getBusiness()),[P,setP]=useState(()=>({...getPrices(),...initial.prices}));
 const [busy,setBusy]=useState(false),[error,setError]=useState("");
 async function persist(body){
  if(busy)return;setBusy(true);setError("");
  try{siteSettings=await api("PATCH","/api/admin/settings",body);toast("Ayarlar kaydedildi");return siteSettings}catch(e){setError(e.message)}finally{setBusy(false)}
 }
 const PL={site:"⚡ Hızlı Site",is:"💼 İş Uygulaması",platform:"🏗️ Gelişmiş Platform",mobil:"📱 Mobil paket",bakim:"🛠️ Bakım (aylık)",hosting:"🌐 Barındırma (aylık)",ai:"🤖 AI eklentisi (aylık)"};
 return html`<div><h1>Ayarlar</h1>${error&&html`<p role="alert">${error}</p>`}
  <div class="box"><b>İşletme ayarları</b>
   <label style=${{display:"block",marginTop:10}}>Talepleri alacağınız WhatsApp numarası<input class="in" style=${{width:"100%",marginTop:4}} placeholder="905xxxxxxxxx" value=${S.whatsapp||""} onInput=${e=>setS({...S,whatsapp:e.target.value})}/></label>
   <p style=${{color:"var(--mut)",fontSize:12}}>Dolu olursa, müşteri talep gönderdiğinde özet WhatsApp'ta size hazır mesaj olarak açılır.</p>
   <label style=${{display:"block",marginTop:6}}>Hostinger referans / partner bağlantınız<input class="in" style=${{width:"100%",marginTop:4}} placeholder="https://hostinger.com?REFERRALCODE=…" value=${S.hostingerRef||""} onInput=${e=>setS({...S,hostingerRef:e.target.value})}/></label>
   <p style=${{color:"var(--mut)",fontSize:12}}>Sihirbazdaki "Hostinger'da sorgula" butonu bu bağlantıyı kullanır; komisyon size yazılır.</p>
   <button class="btn" disabled=${busy} onClick=${()=>persist({business:S})}>Kaydet</button></div>
  <div class="box"><b>Paket fiyatları (₺)</b><div style=${{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(230px,1fr))",gap:10,marginTop:10}}>${Object.keys(PL).map(k=>html`<label>${PL[k]}<input class="in" type="number" style=${{width:"100%",marginTop:4}} value=${P[k]} onInput=${e=>setP({...P,[k]:+e.target.value||0})}/></label>`)}</div>
   <div style=${{display:"flex",gap:8,marginTop:10}}><button class="btn" disabled=${busy} onClick=${()=>persist({prices:P})}>Fiyatları kaydet</button><button class="btn g" disabled=${busy} onClick=${()=>{setP({...DEFAULT_PRICES});persist({prices:DEFAULT_PRICES})}}>Varsayılana dön</button></div></div>
  <${TemplateCostTable}/>
  <div class="box"><b>GitHub token (isteğe bağlı)</b><p style=${{color:"var(--mut)",fontSize:12}}>Saatlik limit 60 → 5000. Sadece bu tarayıcıda saklanır, yetki gerekmez.</p>
   <div style=${{display:"flex",gap:8}}><input class="in" type="password" style=${{flex:1}} value=${t} onInput=${e=>setT(e.target.value)} aria-label="GitHub token" placeholder="github_pat_…"/><button class="btn" onClick=${()=>{LS.set("token",t.trim());toast("Kaydedildi")}}>Kaydet</button></div></div>
  <div class="box"><b>Veri</b><p style=${{color:"var(--mut)",fontSize:12}}>Bu tarayıcıdaki proje listesi, kuyruk ve yerel talep kopyalarını temizleyebilirsiniz.</p><button class="btn g" onClick=${()=>{if(!confirm("Bu tarayıcıdaki yerel kayıtlar temizlensin mi?"))return;["saved","secs","builds","q","orders"].forEach(k=>LS.set(k,null));location.reload()}}>Yerel kayıtları temizle</button></div></div>`;
}

/* ================= v3.0 — STÜDYO · MAĞAZA · API ================= */
const API=((window.GMS_CONFIG||{}).api||"").replace(/\/$/,"");
const PROD_ORIGIN="https://gitmapp.com", DEV_ORIGIN="https://dev.gitmapp.com", DEV_API="https://api-dev.gitmapp.com";
const IS_DEV_ORIGIN=location.origin===DEV_ORIGIN;
const IS_DEV_ENV=IS_DEV_ORIGIN&&window.GMS_CONFIG?.env==="test"&&API===DEV_API;
const ENV_DESTINATION=IS_DEV_ORIGIN?PROD_ORIGIN:DEV_ORIGIN;
const ENV_LINK_LABEL=IS_DEV_ORIGIN?"Canlı Gitmapp’i aç":"Dev ortamını aç";
if(IS_DEV_ENV){
 const removeLegacyEnv=()=>{for(const el of document.body.children)if(el.tagName==="DIV"&&el.getAttribute("aria-hidden")==="true"&&el.textContent==="TEST ORTAMI"&&el.style.position==="fixed")el.remove();};
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",removeLegacyEnv,{once:true});else removeLegacyEnv();
}

let API_ON=false;
const TOK={get:()=>LS.get("tok","")||"",set:t=>LS.set("tok",t||"")};
const SID=(()=>{let s=LS.get("sid","");if(!s){s=Math.random().toString(36).slice(2,12)+Date.now().toString(36);LS.set("sid",s)}return s})();
// Sağlık kontrolü: oturum anahtarı göndermez (tarayıcı ön isteği/OPTIONS gerekmez), önbelleğe takılmaz; başarısızlığın nedenini saklar
async function ping(signal){const t0=Date.now();try{const r=await fetch(API+"/api/health",{signal,cache:"no-store"});if(!r.ok){window.__gmNetErr="sunucu "+r.status+" döndü"+(r.status===502||r.status===503?" (büyük olasılıkla güncelleniyor)":"");throw new Error(window.__gmNetErr)}const j=await r.json();window.__gmNetErr="";window.__gmPingMs=Date.now()-t0;return j}
 catch(e){if(!window.__gmNetErr||e.name==="AbortError"||e.name==="TypeError")window.__gmNetErr=e.name==="AbortError"?"yanıt 10 sn içinde gelmedi":!navigator.onLine?"cihaz çevrimdışı":"ağ isteği engellendi ya da sunucu kapalı";throw e}}
function voiceErrorMetadata(value){
 const out={},j=value&&typeof value==="object"?value:{};
 const integer=n=>Number.isSafeInteger(n)&&n>=0&&n<=1000000;
 const timestamp=v=>typeof v==="string"&&v.length<=40&&Number.isFinite(Date.parse(v))?new Date(v).toISOString():null;
 if(typeof j.code==="string"&&/^(voice|provider)_[a-z_]{1,64}$/.test(j.code))out.code=j.code;
 if(j.scope==="voice"||j.scope==="provider")out.scope=j.scope;
 if(typeof j.retryable==="boolean")out.retryable=j.retryable;
 if(integer(j.retryAfter))out.retryAfter=j.retryAfter;
 const resetAt=timestamp(j.resetAt);if(resetAt)out.resetAt=resetAt;
 if(j.voiceQuota&&typeof j.voiceQuota==="object"){
  const quota={};for(const field of ["limit","used","reserved","remaining","retryAfter"])if(integer(j.voiceQuota[field]))quota[field]=j.voiceQuota[field];
  const reset=timestamp(j.voiceQuota.resetAt);if(reset)quota.resetAt=reset;
  if(typeof j.voiceQuota.blocked==="boolean")quota.blocked=j.voiceQuota.blocked;
  if(Object.keys(quota).length)out.voiceQuota=quota;
 }
 return out;
}
async function api(method,path,body,signal){
 if(!API)throw new Error("Sunucu yapılandırılmadı");
 const t=TOK.get();
 const read=method==="GET" && /^\/api\/(?:ai\/models|admin\/ai|agent\/projects|oti\/follow|(?:admin\/)?dot\/(?:state|push|approvals))(?:\?|$)/.test(path);
 const send=()=>fetch(API+path,{method,signal,headers:{"Content-Type":"application/json",...(t?{Authorization:"Bearer "+t}:{})},body:body?JSON.stringify(body):undefined});
 let r;
 for(let attempt=0;attempt<2;attempt++){
  try{
   r=await send();
   if(!read||attempt||![502,503,504].includes(r.status))break;
   await r.body?.cancel?.().catch(()=>{});
  }catch(error){
   if(signal?.aborted||error.name==="AbortError")throw error;
   if(!read||attempt)throw new Error(read?"Gitmapp’e bağlanamadım. Biraz sonra tekrar dene.":"Sunucudan yanıt alınamadı. Tekrar denemeden önce işlem durumunu kontrol et.");
  }
  await new Promise(resolve=>setTimeout(resolve,650));
  if(signal?.aborted||t!==TOK.get())throw new DOMException("İstek iptal edildi","AbortError");
 }
 let j={};try{j=await r.json()}catch(e){}
 if(!r.ok){
  if(!path.startsWith("/api/events")&&typeof window!=="undefined")window.__gmActivityLog?.push?.({kind:"api_error",level:"error",label:method+" "+path.split("?")[0]+" ("+r.status+")",detail:String(j.error||r.status).slice(0,140)});
  if(path.startsWith("/api/admin/") && (r.status===401||r.status===403) && t && t===TOK.get())
   dispatchEvent(new CustomEvent("gm:admin-session",{detail:r.status}));
  const e=new Error(j.error||("Sunucu hatası ("+r.status+")"));e.status=r.status;if(j.reason)e.reason=j.reason;if(r.status===402&&j.reason==="free_limit")dispatchEvent(new CustomEvent("gm:invite",{detail:{reason:"free_limit"}}));e.execution=j.execution;
  if(/^\/api\/(?:admin\/)?dot\/(?:voice|live-token)(?:\?|$)/.test(path))Object.assign(e,voiceErrorMetadata(j));
  throw e}if(path!=="/api/admin/credits"&&t===TOK.get())crEvent(j);return j;
}
function crEvent(j){if(!j||typeof j!=="object")return;const balance=j.remainingCredits??j.credits;if(balance!=null&&isFinite(+balance))dispatchEvent(new CustomEvent("gm:credits",{detail:{credits:+balance,spent:+(j.spent||(j.remainingCredits!=null?j.credits:0)||0)}}))}
// ---------- v5.11 — Ayarlar: cihazda anında uygulanır, giriş yapılmışsa hesaba da kaydedilir ----------
const GS_DEF={notify:false,haptics:true,wake:true,level:"auto",reduceMotion:false,sendKey:"enter",voice:true,guide:false,engine:true,listed:true,analytics:true,ghost:false,flow:"normal",pins:[],uiLayout:"sidebar",otiNightVeil:true};
let GS={...GS_DEF,...(LS.get("gmSettings",null)||{})};
if(!LS.get("gsV591",false)){GS={...GS,ghost:false,guide:false};LS.set("gmSettings",GS);LS.set("gsV591",true)}
function applyGS(){try{window.__gmSettings=GS;const root=document.documentElement;root.classList.toggle("rm",!!GS.reduceMotion);root.dataset.otiVeil=GS.otiNightVeil===false?"off":"on";root.dataset.uiLayout=GS.uiLayout||"sidebar"}catch(e){}}
applyGS();
function gsSet(p,sync=true){GS={...GS,...p};LS.set("gmSettings",GS);applyGS();dispatchEvent(new Event("gm:settings"));if(sync&&API_ON&&TOK.get())api("PATCH","/api/me/profile",{prefs:p}).catch(()=>{})}
function gsFromUser(u){if(!u||!u.prefs||!Object.keys(u.prefs).length)return;GS={...GS_DEF,...GS,...u.prefs};LS.set("gmSettings",GS);applyGS();if(u.prefs.sahne)window.GitmappSahne?.setSahne?.(u.prefs.sahne,{sync:false});if(u.prefs.shellBg)window.GitmappSahne?.setShellBg?.(u.prefs.shellBg,{sync:false});if(u.prefs.shellAccent)window.GitmappAntigravityWorkbench?.setShellAccent?.(u.prefs.shellAccent);dispatchEvent(new Event("gm:settings"))}
function useGS(){const [,f]=useState(0);useEffect(()=>{const h=()=>f(x=>x+1);addEventListener("gm:settings",h);return()=>removeEventListener("gm:settings",h)},[]);return GS}
const openSettings=(tab)=>dispatchEvent(new CustomEvent("gm:settings-open",{detail:{tab:tab||"genel"}}));
const PROFILE_ROLES=["Restoran ve kafe","Sağlık ve klinik","Eğitim","E-ticaret ve mağaza","Emlak","Hizmet işletmesi","Pazarlama ve ajans","Yazılım ve teknoloji","Finans","Öğrenci","Diğer"];
const ST_TABS=[["genel","Genel","sliders"],["gorunum","Görünüm","palette"],["kisayollar","Kısayollar","command"],["modeller","Modeller","cpu"],["profil","Profil","user"],["gizlilik","Gizlilik","lock"],["telefon","Telefon","phone"],["fatura","Faturalandırma","card"],["kullanim","Kullanım","chart"],["yetenekler","Yetenekler","sparkles"],["baglantilar","Bağlantılar","plug"]];
const ST_INTRO={genel:"Çalışma düzeni, güvenlik ilkeleri ve temel davranış ayarları. Değişiklikler anında uygulanır.",gorunum:"Oti gece süzmesi, kabuk vurgu tonu ve hareket tercihlerin.",kisayollar:"Tüm çalışma alanında geçerli hızlı klavye kısayolları.",modeller:"Yapay zekâ model yönlendirmesi ve kredi politikası.",profil:"Gitmapp'in seni tanıması için. Buradaki bilgiler Stüdyo ve Asistan'ın her yanıtına eklenir; böylece her seferinde kendini anlatmana gerek kalmaz.",gizlilik:"Yaptıklarının kimlere görüneceği ve hangi verilerin tutulacağı.",fatura:"Kredi bakiyen ve kredi yükleme. Kredi yalnızca bir üretim başarıyla bittiğinde düşer; durdurulan ya da yarıda kalan işler ücretsizdir.",kullanim:"Son 30 günde neye ne kadar kredi harcadığın.",yetenekler:"Gitmapp'in yardımcı özelliklerini aç ya da kapat. Kapattığın özellik arka planda da çalışmaz.",baglantilar:"Gitmapp'in bağlandığı hesaplar ve kendi yapay zekâ anahtarların."};
const KL_USE={build:"Üretim",plan:"Plan",review:"Kontrol",todos:"Ajan listesi",design:"Tasarım",convert:"GitHub dönüştürme",proto:"Prototip"};
function StRow({t,d,children,col}){return html`<div class=${"st-row"+(col?" col":"")}><div class="st-l"><b>${t}</b>${d&&html`<small>${d}</small>`}</div><div class="st-c">${children}</div></div>`}
function StSw({on,set,label}){return html`<button type="button" role="switch" aria-checked=${!!on} aria-label=${label} class=${"st-sw"+(on?" on":"")} onClick=${()=>set(!on)}><i></i></button>`}
function shrinkImage(file,size=160){return new Promise((ok,bad)=>{if(!/^image\/(png|jpeg|webp)$/.test(file.type))return bad(new Error("PNG, JPEG ya da WebP seç"));if(file.size>10*1024*1024)return bad(new Error("En fazla 10 MB"));
 const fr=new FileReader();fr.onload=()=>{const im=new Image();im.onload=()=>{const c=document.createElement("canvas");c.width=c.height=size;const x=c.getContext("2d");const s=Math.min(im.width,im.height);x.drawImage(im,(im.width-s)/2,(im.height-s)/2,s,s,0,0,size,size);let u=c.toDataURL("image/webp",.85);if(!u.startsWith("data:image/webp"))u=c.toDataURL("image/jpeg",.85);ok(u)};im.onerror=()=>bad(new Error("Görsel okunamadı"));im.src=fr.result};fr.onerror=()=>bad(new Error("Dosya okunamadı"));fr.readAsDataURL(file)})}
function UserAvatar({u,s=34}){const ini=((u.name||u.email||"?").split(/[\s@]/).filter(Boolean).slice(0,2).map(x=>x[0]).join("")||"?").toUpperCase();
 return u.avatar?html`<img class="avatar img" src=${u.avatar} alt="" width=${s} height=${s} style=${{width:s,height:s}}/>`:html`<span class="avatar" style=${{width:s,height:s,fontSize:Math.round(s*.38)}}>${ini}</span>`}
/* ================= v5.64 — TELEFON UYUMU (iPhone · Android) =================
   Kurulum (ana ekrana ekle), bildirim, titreşim, uygulama rozeti, ekranı açık tutma ve
   klavye algılama. Desteklemeyen cihazda her işlev sessizce devre dışı kalır. */
const GMD={
 ios:/iPad|iPhone|iPod/.test(navigator.userAgent)||navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1,
 android:/Android/i.test(navigator.userAgent),
 standalone:()=>matchMedia("(display-mode: standalone)").matches||navigator.standalone===true,
 touch:()=>matchMedia("(pointer: coarse)").matches,
 installEvt:null,installed:false,lock:null,
 canPrompt:()=>!!GMD.installEvt,
 // iPhone'da bildirim yalnızca ana ekrana eklenmiş uygulamada (iOS 16.4+) çalışır
 notifySupported:()=>"Notification" in window&&"serviceWorker" in navigator&&(!GMD.ios||GMD.standalone()),
 notifyState:()=>!("Notification" in window)?"unsupported":Notification.permission,
 async askNotify(){if(!GMD.notifySupported())return "unsupported";try{const r=await Notification.requestPermission();gsSet({notify:r==="granted"});dispatchEvent(new Event("gm:device"));return r}catch(e){return "denied"}},
 async notify(title,body,tag){if(!GS.notify||GMD.notifyState()!=="granted")return false;try{const o={body,tag:tag||"gitmapp",icon:"pwa/icon-192.png?v=corp3",badge:"pwa/icon-maskable-192.png?v=corp3",data:{url:location.href},renotify:true,silent:false};const reg=await navigator.serviceWorker?.getRegistration();if(reg)await reg.showNotification(title,o);else new Notification(title,o);return true}catch(e){return false}},
 buzz(p){if(GS.haptics===false)return;try{navigator.vibrate&&navigator.vibrate(p)}catch(e){}},
 badge(n){try{if(n)navigator.setAppBadge?.(n);else navigator.clearAppBadge?.()}catch(e){}},
 async keepAwake(on){GMD.wantAwake=on;try{if(on&&GS.wake!==false&&"wakeLock" in navigator&&!GMD.lock&&!document.hidden){GMD.lock=await navigator.wakeLock.request("screen");GMD.lock.addEventListener("release",()=>{GMD.lock=null})}else if(!on&&GMD.lock){const l=GMD.lock;GMD.lock=null;await l.release()}}catch(e){}},
 async install(){const e=GMD.installEvt;if(e){GMD.installEvt=null;try{await e.prompt();const c=await e.userChoice;dispatchEvent(new Event("gm:device"));return c?.outcome==="accepted"?"accepted":"dismissed"}catch(x){}}return GMD.ios?"ios":"manual"},
 caps(){return [
  ["Ana ekrana ekleme",GMD.standalone()?"Yüklü":GMD.canPrompt()||GMD.ios||GMD.android?"Hazır":"Tarayıcı menüsünden"],
  ["Bildirimler",GMD.notifySupported()?({granted:"Açık",denied:"Engellendi",default:"İzin bekliyor"})[GMD.notifyState()]||"Yok":GMD.ios?"Önce ana ekrana ekle":"Desteklenmiyor"],
  ["Titreşim","vibrate" in navigator?"Var":GMD.ios?"iPhone desteklemiyor":"Yok"],
  ["Ekranı açık tutma","wakeLock" in navigator?"Var":"Yok"],
  ["Paylaşma menüsü",navigator.share?"Var":"Kopyalama ile"],
  ["Uygulama rozeti","setAppBadge" in navigator?"Var":"Yok"],
  ["Canlı sesli sohbet",!!navigator.mediaDevices?.getUserMedia&&typeof RTCPeerConnection==="function"?"Destekleniyor":"Desteklenmiyor"]]}
};
addEventListener("beforeinstallprompt",e=>{e.preventDefault();GMD.installEvt=e;window.__gmInstallPrompt=e;dispatchEvent(new Event("gm:device"))});
addEventListener("appinstalled",()=>{GMD.installEvt=null;window.__gmInstallPrompt=null;GMD.installed=true;dispatchEvent(new Event("gm:device"))});
(()=>{const root=document.documentElement;
 root.classList.toggle("ios",GMD.ios);root.classList.toggle("android",GMD.android);root.classList.toggle("standalone",GMD.standalone());
 // Klavye açıkken kabuk ve sol menü görünen alana (--vvh / --vv-top) sabitlenir; scrollIntoView döngüsü yok.
 const vv=window.visualViewport;
 const isEditable=el=>!!el&&(/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)&&!/^(checkbox|radio|range|button|submit|reset|color|file|hidden|image)$/i.test(el.type||"")||el.isContentEditable);
 const typing=()=>isEditable(document.activeElement);
 const touchLike=()=>GMD.touch()||GMD.ios||GMD.android||(navigator.maxTouchPoints||0)>0;
 let prevAppH=-1,prevVvh=-1,prevVvTop=-1,prevKb=-1,prevKbH=-1,prevOpen=null,lastRevealedEl=null,rafId=0,timers=[];
 let baseH=0,baseOrient="";
 const resetWindowScroll=()=>{
  let didReset=false;
  const body=document.body;
  if(window.scrollY>0||window.scrollX>0||root.scrollTop>0||(body&&body.scrollTop>0)){
   didReset=true;
   try{window.scrollTo(0,0)}catch{}
   try{root.scrollTop=0}catch{}
   try{if(body)body.scrollTop=0}catch{}
  }
  return didReset;
 };
 const revealInInnerScroll=(ae,vt,vh)=>{
  // SideChat, Studio prompt veya Oti sohbet alanına odaklanıldığında kardeş mesaj listesini en alta kaydır
  const sideChat=ae?.closest?.(".gm-side-chat");
  if(sideChat){
   const scList=sideChat.querySelector(".gm-sc-list");
   if(scList)scList.scrollTop=scList.scrollHeight;
  }
  const studioIn=ae?.closest?.(".ws-in");
  if(studioIn){
   const msgs=studioIn.parentElement?.querySelector?.(".ws-msgs");
   if(msgs)msgs.scrollTop=msgs.scrollHeight;
  }
  const dotBar=ae?.closest?.(".gm-dot-composer-bar");
  if(dotBar){
   const log=dotBar.closest?.(".gm-dot-chat-col,.gm-dot-body")?.querySelector?.(".gm-dot-log");
   if(log)log.scrollTop=log.scrollHeight;
  }
  const target=ae?.closest?.("form.gbox, .home-reference-composer, .cp-box, .gm-dot-composer")||ae;
  let p=ae?.parentElement;
  while(p&&p!==document.body&&p!==document.documentElement){
   const stop=p.matches?.(".app.work-shell,dialog,.ag-right-panel,.gm-side-chat,.oti-conversation,.ag-cap-modal,.ag-reference-dialog");
   const cs=getComputedStyle(p);
   if((cs.overflowY==="auto"||cs.overflowY==="scroll")&&p.scrollHeight>p.clientHeight+2){
    const pRect=p.getBoundingClientRect();
    const visTop=Math.max(pRect.top,vt)+8,visBot=Math.min(pRect.bottom,vt+vh)-10;
    const tRect=target.getBoundingClientRect();
    const aRect=tRect.height>(visBot-visTop)?ae.getBoundingClientRect():tRect;
    if(aRect.bottom>visBot&&visBot>visTop)p.scrollTop+=Math.ceil(aRect.bottom-visBot);
    else if(aRect.top<visTop)p.scrollTop-=Math.ceil(visTop-aRect.top);
    return;
   }
   if(stop)break;
   p=p.parentElement;
  }
 };
 const sync=()=>{
  rafId=0;
  try{
   const iw=Math.max(0,Math.round(window.innerWidth||0));
   const ih=Math.max(0,Math.round(window.innerHeight||0));
   const vh=vv?Math.max(0,Math.round(vv.height)):ih;
   const rawVt=vv?Math.max(0,Math.round(vv.offsetTop||0)):0;
   const zoomed=!!(vv&&vv.scale>1.02);
   const rawKb=Math.max(0,ih-vh);
   const ae=document.activeElement;
   const activeTyping=isEditable(ae);
   const orient=(iw>=ih?"L":"P")+":"+Math.round(iw/64);
   if(!activeTyping){
    if(orient!==baseOrient||rawVt===0){baseOrient=orient;baseH=Math.max(ih,vh)}
   }else if(orient!==baseOrient){
    baseOrient=orient;baseH=Math.max(ih,vh);
   }
   const resizedKb=touchLike()&&baseH>0?Math.max(0,baseH-vh):0;
   const androidResized=touchLike()&&GMD.android&&activeTyping&&(screen.height-vh>180);
   const open=activeTyping&&!zoomed&&(prevOpen?(rawKb>=60||resizedKb>=60||androidResized||(touchLike()&&rawVt>20)):(rawKb>100||resizedKb>100||androidResized||(touchLike()&&rawVt>40)));
   const vt=open?Math.min(rawVt,Math.max(0,ih-vh)):0;
   const kb=open?Math.max(rawKb,resizedKb):0;
   const kbH=open?vh:ih;
   const vvhShrank=prevVvh>0&&vh<prevVvh;
   if(ih!==prevAppH){prevAppH=ih;root.style.setProperty("--app-h",ih+"px")}
   if(vh!==prevVvh){prevVvh=vh;root.style.setProperty("--vvh",vh+"px");root.style.setProperty("--vv-h",vh+"px")}
   if(kbH!==prevKbH){prevKbH=kbH;root.style.setProperty("--kb-h",kbH+"px")}
   if(vt!==prevVvTop){prevVvTop=vt;root.style.setProperty("--vv-top",vt+"px")}
   if(kb!==prevKb){prevKb=kb;root.style.setProperty("--kb-offset",kb+"px")}
   const wasOpen=!!prevOpen;
   if(open!==prevOpen){
    prevOpen=open;
    root.classList.toggle("kb-open",open);
    root.dataset.kbOpen=open?"true":"false";
   }
   if(open||(wasOpen&&!open)||(activeTyping&&touchLike()&&document.querySelector(".app.work-shell"))){
    if(resetWindowScroll())schedule();
   }
   if(!open){lastRevealedEl=null;return}
   if(!wasOpen||ae!==lastRevealedEl||vvhShrank){
    lastRevealedEl=ae;
    revealInInnerScroll(ae,vt,vh);
    if(vt>0)scheduleLater(120);
   }
  }catch(e){}
 };
 const schedule=()=>{if(!rafId)rafId=requestAnimationFrame(sync)};
 const scheduleLater=ms=>{const id=setTimeout(()=>{timers=timers.filter(x=>x!==id);schedule()},ms);timers.push(id)};
 window.GitmappViewportSync=schedule;
 addEventListener("resize",schedule,{passive:true});
 addEventListener("scroll",schedule,{passive:true});
 addEventListener("orientationchange",()=>scheduleLater(250),{passive:true});
 addEventListener("pageshow",schedule,{passive:true});
 if(vv){vv.addEventListener("resize",schedule,{passive:true});vv.addEventListener("scroll",schedule,{passive:true})}
 addEventListener("focusin",()=>{schedule();scheduleLater(60);scheduleLater(180);scheduleLater(350);scheduleLater(550)},{passive:true});
 addEventListener("focusout",()=>{scheduleLater(120);scheduleLater(280)},{passive:true});
 document.addEventListener("visibilitychange",()=>{if(!document.hidden){GMD.badge(0);if(GMD.wantAwake)GMD.keepAwake(true);scheduleLater(100)}});
 sync();
})();
// Sıfır sarsıntılı textarea boyutlandırma (field-sizing:content veya tek satır kipinde reflow yok)
window.GitmappAutoSizeTextarea=function(el,maxH=150,important=false){
 if(!el||!el.isConnected)return;
 try{
  const cs=getComputedStyle(el);
  if(el.classList.contains("prompt-one-line")&&cs.whiteSpace==="pre"){
   if(el.style.height)el.style.removeProperty("height");
   delete el.dataset.gmAutoH;
   return;
  }
  if(typeof CSS!=="undefined"&&CSS.supports?.("field-sizing","content")&&cs.fieldSizing==="content"){
   if(el.style.height)el.style.removeProperty("height");
   delete el.dataset.gmAutoH;
   return;
  }
  const apply=h=>{if(important)el.style.setProperty("height",h,"important");else el.style.height=h};
  const nextLen=(el.value||"").length;
  const prevLen=el.dataset.gmLastLen!=null?Number(el.dataset.gmLastLen):-1;
  const prevH=el.dataset.gmAutoH!=null?Number(el.dataset.gmAutoH):-1;
  if(nextLen>=prevLen&&prevH>0){
   const sh=el.scrollHeight;
   if(sh<=prevH+1){el.dataset.gmLastLen=String(nextLen);return}
   const nextH=Math.min(Math.round(sh),maxH);
   apply(nextH+"px");
   el.dataset.gmAutoH=String(nextH);
   el.dataset.gmLastLen=String(nextLen);
   return;
  }
  const savedTop=el.scrollTop;
  apply("0px");
  const minH=parseFloat(cs.minHeight)||0;
  const nextH=Math.round(Math.max(minH,Math.min(el.scrollHeight,maxH)));
  apply(nextH+"px");
  el.scrollTop=savedTop;
  el.dataset.gmAutoH=String(nextH);
  el.dataset.gmLastLen=String(nextLen);
 }catch(e){}
};
// Telefonda tek seferlik yardımcı: ana ekrana ekleme ve bildirim izni (kullanıcı istemeden açılmaz, 14 gün susar)
function MobileHelper({view,toast}){
 const [,tick]=useState(0);const [sheet,setSheet]=useState(false);const [ask,setAsk]=useState(false);
 useEffect(()=>{const h=()=>tick(x=>x+1);const a=()=>setAsk(true),i=()=>setSheet(true);addEventListener("gm:device",h);addEventListener("gm:ask-notify",a);addEventListener("gm:ios-install",i);return()=>{removeEventListener("gm:device",h);removeEventListener("gm:ask-notify",a);removeEventListener("gm:ios-install",i)}},[]);
 useEffect(()=>{const n=(LS.get("visits",0)||0)+1;LS.set("visits",n)},[]);
 const snooze=k=>LS.set(k,Date.now()+14*864e5);
 const quiet=k=>(LS.get(k,0)||0)>Date.now();
 const install=async()=>{const r=await GMD.install();if(r==="ios")setSheet(true);else if(r==="manual")toast("Tarayıcı menüsünden “Uygulamayı yükle” ya da “Ana ekrana ekle”yi seç");else if(r==="accepted"){toast("Gitmapp ana ekranına eklendi");GMD.buzz(20)}snooze("installSnooze")};
 const showInstall=GMD.touch()&&!GMD.standalone()&&!GMD.installed&&(GMD.canPrompt()||GMD.ios)&&!quiet("installSnooze")&&(LS.get("visits",0)||0)>=2&&!["studio"].includes(view);
 const showAsk=ask&&GMD.notifyState()==="default"&&GMD.notifySupported()&&!quiet("notifySnooze");
 return html`${showInstall&&!showAsk&&html`<div class="mh-card" role="dialog" aria-label="Gitmapp'i ana ekrana ekle"><img src="pwa/icon-192.png?v=corp3" alt="" width="40" height="40"/><div><b>Gitmapp'i ana ekrana ekle</b><span>Tam ekran açılır, işin bitince bildirim alırsın.</span></div><button class="mh-go" onClick=${install}>Ekle</button><button class="ib sm" aria-label="Şimdi değil" onClick=${()=>{snooze("installSnooze");tick(x=>x+1)}}><${Icon} n="x" s=${14}/></button></div>`}
 ${showAsk&&html`<div class="mh-card" role="dialog" aria-label="Bildirim izni"><span class="mh-ic"><${Icon} n="bell" s=${18}/></span><div><b>İşin bitince haber verelim mi?</b><span>Uygulaman hazır olduğunda telefonuna bildirim gelir; ekranı kapatıp başka işe geçebilirsin.</span></div><button class="mh-go" onClick=${async()=>{const r=await GMD.askNotify();setAsk(false);snooze("notifySnooze");toast(r==="granted"?"Bildirimler açık":"Bildirim izni verilmedi · Ayarlar › Telefon'dan açabilirsin")}}>Aç</button><button class="ib sm" aria-label="Şimdi değil" onClick=${()=>{snooze("notifySnooze");setAsk(false)}}><${Icon} n="x" s=${14}/></button></div>`}
 ${sheet&&html`<div class="mh-bg" onClick=${()=>setSheet(false)}><div class="mh-sheet" role="dialog" aria-label="iPhone'da ana ekrana ekleme" onClick=${e=>e.stopPropagation()}><div class="sheet-grab"></div>
  <h3>iPhone'da ana ekrana ekle</h3><ol>
   <li><span class="mh-n">1</span><span>Safari'nin alt çubuğundaki <b>Paylaş</b> düğmesine dokun <span class="mh-share" aria-hidden="true">⬆︎</span></span></li>
   <li><span class="mh-n">2</span><span>Listeyi kaydırıp <b>Ana Ekrana Ekle</b>'yi seç</span></li>
   <li><span class="mh-n">3</span><span>Sağ üstteki <b>Ekle</b>'ye dokun</span></li></ol>
  <p>Ana ekrandan açtığında Gitmapp tam ekran çalışır ve iOS 16.4 ve sonrasında bildirim gönderebilir.</p>
  <button class="btn" style=${{width:"100%"}} onClick=${()=>setSheet(false)}>Anladım</button></div></div>`}`;
}
function PhoneSettings({toast,go,close}){
 const gs=useGS();const [,tick]=useState(0);useEffect(()=>{const h=()=>tick(x=>x+1);addEventListener("gm:device",h);return()=>removeEventListener("gm:device",h)},[]);
 const st=GMD.notifyState();
 return html`
  <${StRow} t="Uygulamayı İndir & Kur" d="Android APK, iOS WebClip Profili, Masaüstü PWA ve Google Play / App Store paketleri.">
   <div style=${{display:"flex",gap:"6px",flexWrap:"wrap"}}>
    <button type="button" class="btn g s" onClick=${()=>{close?.();if(go)go("indir");else location.hash="#indir"}}><${Icon} n="download" s=${14}/> İndirme Merkezi</button>
    <a class="btn g s" href=${API+"/api/app/download/gitmapp-android.apk"} download>APK</a>
    <a class="btn g s" href=${API+"/api/app/download/gitmapp-ios.mobileconfig"} download>iOS</a>
   </div>
  <//>
  <${StRow} t="Uygulama olarak kullan" d=${GMD.standalone()?"Gitmapp ana ekranından tam ekran çalışıyor.":GMD.ios?"Safari'de Paylaş › Ana Ekrana Ekle. Tam ekran açılır ve bildirim alabilirsin.":"Ana ekrana ekleyince tarayıcı çubukları olmadan tam ekran açılır."}>${GMD.standalone()?html`<span class="st-val">Yüklü</span>`:html`<button class="btn g s" onClick=${async()=>{const r=await GMD.install();if(r==="ios")dispatchEvent(new Event("gm:ios-install"));if(r==="ios"||r==="manual")toast(GMD.ios?"Safari’de Paylaş → Ana Ekrana Ekle’yi seç":"Tarayıcı menüsünden “Uygulamayı yükle”yi seç")}}>Ana ekrana ekle</button>`}<//>
  <${StRow} t="İş bitince bildirim" d=${!GMD.notifySupported()?(GMD.ios?"iPhone'da bildirim için önce Gitmapp'i ana ekrana ekle (iOS 16.4+).":"Bu tarayıcı bildirim desteklemiyor."):st==="denied"?"Bildirim izni engellenmiş. Telefon ayarlarından ya da tarayıcının site ayarlarından açabilirsin.":"Uygulaman hazır olduğunda ya da işlem yarıda kaldığında telefonuna bildirim gelir."}>${GMD.notifySupported()&&st!=="denied"&&html`<${StSw} on=${gs.notify&&st==="granted"} set=${async v=>{if(!v){gsSet({notify:false});return}const r=st==="granted"?"granted":await GMD.askNotify();gsSet({notify:r==="granted"});if(r==="granted")GMD.notify("Bildirimler açık","İşin bitince buradan haber vereceğiz.","test")}} label="İş bitince bildirim"/>`}<//>
  <${StRow} t="Titreşim" d=${"vibrate" in navigator?"Gönderdiğinde, iş bittiğinde ve hata olduğunda kısa titreşim.":"Bu cihaz web titreşimini desteklemiyor (iPhone)."}>${"vibrate" in navigator&&html`<${StSw} on=${gs.haptics!==false} set=${v=>{gsSet({haptics:v});if(v)GMD.buzz(20)}} label="Titreşim"/>`}<//>
  <${StRow} t="Üretim sürerken ekranı açık tut" d=${"wakeLock" in navigator?"Kod yazılırken telefon kilitlenmez; iş bitince normale döner.":"Bu tarayıcı desteklemiyor."}>${"wakeLock" in navigator&&html`<${StSw} on=${gs.wake!==false} set=${v=>gsSet({wake:v})} label="Ekranı açık tut"/>`}<//>
  <${StRow} t="Bu cihazda" d=${(GMD.ios?"iPhone / iPad":GMD.android?"Android":"Masaüstü")+" · "+(GMD.standalone()?"ana ekran uygulaması":"tarayıcı")} col=${true}><div class="st-caps">${GMD.caps().map(([k,v])=>html`<div key=${k}><span>${k}</span><b class=${/^(Var|Açık|Yüklü|Hazır)$/.test(v)?"ok":""}>${v}</b></div>`)}</div><//>`;
}
function SettingsPanel({tab0,auth,toast,go,close,health,myApps=[],onOpenFeedback}){
 const gs=useGS();const [tab,setTab]=useState(tab0||"genel");const [stQuery,setStQuery]=useState("");const u=auth.user;
 const [stPolicy,setStPolicy]=useState(()=>LS.get("gm:executionPolicy","auto")||"auto");
 useEffect(()=>{const h=e=>{const v=e?.detail;if(["approved","auto","turbo"].includes(v))setStPolicy(v)};addEventListener("gm:execution-policy",h);return()=>removeEventListener("gm:execution-policy",h)},[]);
 const pickPolicy=v=>{setStPolicy(v);LS.set("gm:executionPolicy",v);dispatchEvent(new CustomEvent("gm:execution-policy",{detail:v}));toast("Denetmen kipi: "+(v==="approved"?"Onaylı":v==="turbo"?"Turbo":"Otomatik"))};
 const pickLayout=v=>{gsSet({uiLayout:v});dispatchEvent(new CustomEvent("gm:ui-layout",{detail:v}));toast(v==="compact"?"Kompakt şerit düzenine geçildi":"Geniş kenar çubuğu düzenine geçildi")};
 const [f,setF]=useState(()=>u?{name:u.name||"",nickname:u.nickname||"",role:u.role||"",instructions:u.instructions||""}:null);const [saving,setSaving]=useState(false);const [use,setUse]=useState(null);const fileRef=useRef(null);const [profileStatus,setProfileStatus]=useState(null);
 useEffect(()=>{if(u)setF({name:u.name||"",nickname:u.nickname||"",role:u.role||"",instructions:u.instructions||""})},[u&&u.id]);
 useEffect(()=>{if(tab==="kullanim"&&u&&!use)api("GET","/api/me/usage").then(j=>{setUse(j);auth.patch({credits:j.credits})}).catch(e=>toast(e.message))},[tab]);
 const dirty=u&&f&&(f.name!==(u.name||"")||f.nickname!==(u.nickname||"")||f.role!==(u.role||"")||f.instructions!==(u.instructions||""));
 async function saveProfile(extra){setSaving(true);setProfileStatus(null);try{const j=await api("PATCH","/api/me/profile",extra||f);auth.patch(j.user);setProfileStatus({text:extra&&"avatar" in extra?(extra.avatar?"Profil fotoğrafı güncellendi":"Profil fotoğrafı kaldırıldı"):"Profil kaydedildi"})}catch(e){setProfileStatus({text:e.message,error:true})}finally{setSaving(false)}}
 async function pickPhoto(e){const fl=e.target.files&&e.target.files[0];e.target.value="";if(!fl)return;try{const d=await shrinkImage(fl);await saveProfile({avatar:d})}catch(x){setProfileStatus({text:x.message,error:true})}}
 async function buy(c,p){if(!u)return;try{const id="GM-"+Date.now().toString(36).toUpperCase();await api("POST","/api/orders",{id,name:u.name||u.email,email:u.email,brand:"Kredi paketi",tier:"site",mobile:"yok",hosting:"biz",ai:[],bakim:false,idea:c+" kredi satın alma talebi ("+p+" ₺)",type:"kredi",total:p,monthly:0});toast("Talebin alındı ("+id+"). Ödeme bağlantısı e-postana gelecek.")}catch(e){toast(e.message)}}
 async function exportData(){
  let payload;
  if(u&&API_ON){
   try{payload=await api("GET","/api/me/export");payload.cihazAyarlari=GS}catch(e){toast(e.message)}
  }
  if(!payload){payload={dışaAktarım:new Date().toISOString(),profil:u?{ad:u.name,eposta:u.email,hitap:u.nickname,isAlani:u.role,talimatlar:u.instructions,uyelik:u.created}:null,ayarlar:GS,taslak:LS.get("studio:"+(u?.id||"guest"),null)}}
  const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([JSON.stringify(payload,null,2)],{type:"application/json"}));a.download="gitmapp-verilerim.json";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);
 }
 const needLogin=html`<div class="st-login"><p>Bu bölüm hesabına bağlı. Giriş yaptığında ayarların tüm cihazlarında aynı olur.</p><${AuthBox} auth=${auth} health=${health||{}} toast=${toast} reason=""/></div>`;
 const ql=stQuery.trim().toLocaleLowerCase("tr");
 const visibleTabs=(u?.admin?ST_TABS:ST_TABS.filter(([k])=>k!=="modeller")).filter(([k,l])=>!ql||(l.toLocaleLowerCase("tr").includes(ql)||(ST_INTRO[k]||"").toLocaleLowerCase("tr").includes(ql)));
 useEffect(()=>{if(ql&&visibleTabs.length&&!visibleTabs.some(([k])=>k===tab))setTab(visibleTabs[0][0])},[ql]);
 const body=()=>{switch(tab){
  case "genel":return html`
   <${StRow} t="Arayüz düzeni" d="Çalışma alanındaki sol gezinme panelinin masaüstü yerleşimi." col=${true}>
    <div class="ag-layout-cards" role="group" aria-label="Arayüz düzeni">
     <button type="button" class=${"ag-layout-card"+((gs.uiLayout||"sidebar")==="sidebar"?" is-on":"")} aria-pressed=${(gs.uiLayout||"sidebar")==="sidebar"} onClick=${()=>pickLayout("sidebar")}>
      <div class="ag-layout-preview" aria-hidden="true"><span></span><span></span></div>
      <b>Kenar çubuğu</b>
      <small>Sabitlenenler, neon akışlar ve klasörler her an elinin altında.</small>
     </button>
     <button type="button" class=${"ag-layout-card"+(gs.uiLayout==="compact"?" is-on":"")} aria-pressed=${gs.uiLayout==="compact"} onClick=${()=>pickLayout("compact")}>
      <div class="ag-layout-preview is-compact" aria-hidden="true"><span></span><span></span></div>
      <b>Kompakt şerit</b>
      <small>Üretim ve kod okuma için maksimum yatay çalışma alanı açar.</small>
     </button>
    </div>
   <//>
   <${StRow} t="Küresel güvenlik ve izinler" d="Tüm yazar ve Oti işlemlerinde geçerli varsayılan denetmen kilidi." col=${true}>
    <div class="ag-trust-grid" role="group" aria-label="Küresel denetmen kipi">
     ${[["approved","shield","Onaylı","Her kritik adımdan ve dosya yazımından önce onay ister."],["auto","sliders","Otomatik","Güvenli adımları uygular; riskli değişiklikte sorar."],["turbo","zap","Turbo","Onayladığın görevleri kesintisiz uçtan uca tamamlar."]].map(([k,ic,title,desc])=>html`
      <button key=${k} type="button" class=${"ag-trust-card"+(stPolicy===k?" is-on":"")} aria-pressed=${stPolicy===k} onClick=${()=>pickPolicy(k)}>
       <b><${Icon} n=${ic} s=${14}/>${title}</b>
       <small>${desc}</small>
      </button>
     `)}
    </div>
   <//>
   <${StRow} t="Anlatım düzeyi" d="Yapay zekânın seninle nasıl konuşacağı. Otomatik: yazışından anlar."><div class="st-seg">${[["auto","Otomatik"],["yeni","Yeni başlıyorum"],["deneyimli","Deneyimliyim"]].map(([k,l])=>html`<button key=${k} type="button" class=${(gs.level||"auto")===k?"on":""} onClick=${()=>gsSet({level:k})}>${l}</button>`)}</div><//>
   <${StRow} t="Gönderme tuşu" d="Uzun isteklerde Shift+Enter her zaman yeni satır açar."><div class="st-seg">${[["enter","Enter"],["mod","⌘/Ctrl + Enter"]].map(([k,l])=>html`<button key=${k} type="button" class=${gs.sendKey===k?"on":""} onClick=${()=>gsSet({sendKey:k})}>${l}</button>`)}</div><//>
   ${myApps.length>0&&html`<${StRow} t="Bağlı projeler" d=${myApps.length+" kayıtlı proje çalışma alanına bağlı."} col=${true}><div class="st-keys">${myApps.slice(0,6).map(a=>html`<span key=${a.id}><${Icon} n="folder" s=${13}/>${String(a.title||"Proje").slice(0,28)}</span>`)}</div><//>`}
   <${StRow} t="Dil" d="Arayüz Türkçe. İstersen Profil > Talimatlar üzerinden yanıt dilini belirleyebilirsin."><span class="st-val">Türkçe</span><//>`;
  case "gorunum":return html`
   ${window.GitmappSahneUI?.SahneSettingsSection?html`<${window.GitmappSahneUI.SahneSettingsSection} appearance=${window.GitmappAppearance?.getPreference?.()||"dark"} onSetAppearance=${m=>window.GitmappAppearance?.setPreference?.(m)} openPro=${()=>{close();go("pro")}}/>`:(typeof ShellAccentPicker!=="undefined"&&html`<${StRow} t="Kabuk vurgu tonu" d="Sol panel ışığı ve aktif denetimlerin renk vurgusu." col=${true}><${ShellAccentPicker}/><//>`)}
   <${StRow} t="Oti gece süzmesi" d="Oti konuşurken, dinlerken veya arka planda çalışırken alt bölümden derin safir-camgöbeği gece ışığı yükselir."><${StSw} on=${gs.otiNightVeil!==false} set=${v=>gsSet({otiNightVeil:v})} label="Oti gece süzmesi"/><//>
   <${StRow} t="Hareketleri azalt" d="Neon akış, dönen yıldız, dalga ve geçiş animasyonlarını durdurur."><${StSw} on=${gs.reduceMotion} set=${v=>gsSet({reduceMotion:v})} label="Hareketleri azalt"/><//>`;
  case "kisayollar":return html`
   <${StRow} t="Klavye kısayolları" d="Tüm çalışma alanında anında çalışır." col=${true}><div class="st-keys">${[["⌘K","Hızlı arama ve komutlar"],["⇧⌘O","Yeni sohbet veya çalışma"],["⌘,","Ayarları aç / kapat"],["⌘J","Asistan panelini aç / kapat"],["Alt+D","Oti sesli/metin paneli"],["Alt+M","Depo ve çalışma araçları"],["Alt+Shift+T","Gitmapp Sahne değiştir"],["Alt+Shift+←/→","Sayfalar arası geçiş"],["Esc","Akışı veya pencereyi kapat"],["/","Stüdyo eğik çizgi komutları"]].map(([k,l])=>html`<span key=${k}><kbd>${k}</kbd>${l}</span>`)}</div><//>`;
  case "modeller":return u?.admin?html`
   <${StRow} t="Akıllı model seçimi" d="Otomatik yönlendirme her görevde hız, doğrulama derinliği ve maliyet dengesini ayarlar."><button type="button" class="btn g s" onClick=${()=>{close();go("modeller")}}><${Icon} n="cpu" s=${14}/>Model kataloğunu aç</button><//>
   <${StRow} t="Kişisel API ve kredi kullanımı" d="Kendi OpenAI / Anthropic / Gemini anahtarların bağlandığında Gitmapp kredisi harcanmaz."><button type="button" class="btn g s" onClick=${()=>{close();go("hesabim")}}><${Icon} n="key" s=${14}/>Sağlayıcı ve anahtarlar</button><//>`:html`<${StRow} t="Antigravity · Neon Orkestra" d="Gitmapp tüm adımları arka planda otomatik motoruyla yönetir."><span class="chip">Otomatik</span><//>`;
  case "profil":if(!u)return needLogin;return html`
   <${StRow} t="Profil fotoğrafı" d="PNG, JPEG ya da WebP, en fazla 10 MB. Kare olarak kırpılır."><div class="st-ph"><${UserAvatar} u=${u} s=${52}/><button class="btn g s" disabled=${saving} onClick=${()=>fileRef.current.click()}>Yükle</button>${u.avatar&&html`<button class="btn g s" disabled=${saving} onClick=${()=>saveProfile({avatar:""})}>Kaldır</button>`}<input aria-label="Profil görseli" ref=${fileRef} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange=${pickPhoto}/></div><//>
   <${StRow} t="Ad soyad" d="Yayınladığın uygulamalarda geliştirici adı olarak görünür."><input class="st-in" aria-label="Ad soyad" value=${f.name} maxlength="80" onInput=${e=>setF({...f,name:e.target.value})}/><//>
   <${StRow} t="Gitmapp sana nasıl hitap etsin?" d="Ana sayfadaki selamlama ve Asistan bu adı kullanır."><input class="st-in" aria-label="Hitap adı" value=${f.nickname} maxlength="40" placeholder=${(u.name||"").split(" ")[0]||"Adın"} onInput=${e=>setF({...f,nickname:e.target.value})}/><//>
   <${StRow} t="İşini en iyi hangisi tanımlıyor?" d="Üretilen uygulamalardaki örnek veriler, metinler ve öneriler bu alana göre seçilir."><select class="st-in" aria-label="İş alanı" value=${f.role} onChange=${e=>setF({...f,role:e.target.value})}><option value="">Seçilmedi</option>${PROFILE_ROLES.map(r=>html`<option key=${r} value=${r}>${r}</option>`)}</select><//>
   <${StRow} t="Yapay zekâ için talimatlar" d="Her üretimde, kod kontrolünde ve Asistan'da dikkate alınır. Kalıcı isteklerini yaz: marka rengin, dil tonu, olmazsa olmazların. Güvenlik kurallarını değiştiremez." col=${true}><textarea aria-label="Kişisel talimatlar" class="st-in st-ta" rows="5" maxlength="1500" placeholder="Örnek: Markamın rengi lacivert ve turuncu. Metinler samimi ve kısa olsun. Her uygulamada WhatsApp ile iletişim düğmesi bulunsun. Fiyatlar TL ile gösterilsin." value=${f.instructions} onInput=${e=>setF({...f,instructions:e.target.value})}></textarea><div class="st-cnt">${f.instructions.length}/1500</div><//>
   <${StRow} t="E-posta" d=${"Üyelik: "+(u.created?new Date(u.created.replace(" ","T")+"Z").toLocaleDateString("tr-TR",{day:"numeric",month:"long",year:"numeric"}):"—")}><span class="st-val">${u.email}</span><//>
   <div class="st-save">${dirty?html`<span>Kaydedilmemiş değişiklikler var</span><button class="btn g s" onClick=${()=>setF({name:u.name||"",nickname:u.nickname||"",role:u.role||"",instructions:u.instructions||""})}>Vazgeç</button><button class="btn s" disabled=${saving||!f.name.trim()} onClick=${()=>saveProfile()}>Kaydet</button>`:html`<span class="ok"><${Icon} n="check" s=${13}/> Profil güncel</span><span style=${{flex:1}}></span><button class="btn g s" onClick=${()=>{auth.logout();toast("Çıkış yapıldı");close()}}><${Icon} n="logout" s=${14}/> Çıkış yap</button>`}</div>`;
  case "telefon":return html`<${PhoneSettings} toast=${toast} go=${go} close=${close}/>`;
  case "gizlilik":return html`
   <${StRow} t="Yayınladıklarım Keşfet'te listelensin" d="Açıksa “Yayınla” dediğin uygulama vitrinde görünür. Kapalıysa yalnızca bağlantısı olanlar açabilir. Her yayında ayrıca değiştirebilirsin."><${StSw} on=${gs.listed} set=${v=>gsSet({listed:v})} label="Keşfet'te listele"/><//>
   <${StRow} t="Anonim kullanım istatistiği" d="Hangi sayfaların ve özelliklerin kullanıldığını kimliğin olmadan sayar; Gitmapp'i geliştirmemize yardım eder. İçerik ve kodun gönderilmez."><${StSw} on=${gs.analytics} set=${v=>gsSet({analytics:v})} label="Anonim istatistik"/><//>
   <${StRow} t="Verilerimi indir (GDPR / KVKK)" d=${u?"Hesabındaki tüm projeler, asistanlar, ödemeler ve cihaz ayarları taşınabilir JSON olarak iner.":"Bu cihazdaki Stüdyo taslağın ve ayarların JSON olarak iner."}><button type="button" class="btn g s" onClick=${exportData}><${Icon} n="download" s=${14}/> Verilerimi indir</button><//>
   <${StRow} t="Yasal & Güven Merkezi" d="Gizlilik Politikası, 6698 KVKK, Kullanım Koşulları, EU AI Act şeffaflığı ve İade Politikası." col=${true}><div style=${{display:"flex",gap:"8px",flexWrap:"wrap"}}><a class="btn g s" href="yasal/#gizlilik" target="_blank" rel="noopener">Gizlilik</a><a class="btn g s" href="yasal/#kvkk" target="_blank" rel="noopener">KVKK</a><a class="btn g s" href="yasal/#kullanim-kosullari" target="_blank" rel="noopener">Koşullar</a><a class="btn g s" href="yasal/#yapay-zeka" target="_blank" rel="noopener">Yapay Zekâ Şeffaflığı</a><button type="button" class="btn g s" onClick=${()=>{close();dispatchEvent(new CustomEvent("gm:report-content",{detail:{targetType:"ai_output",targetId:""}}))}}><${Icon} n="alert" s=${14}/> Uygunsuz içerik bildir</button></div><//>
   <${StRow} t="Bu cihazdaki taslağı temizle" d="Stüdyo'daki kaydedilmemiş sohbet ve önizleme silinir. Projelerine kaydettiklerin etkilenmez. Geri alınamaz."><button class="btn g s danger" onClick=${()=>{if(confirm("Bu cihazdaki Stüdyo taslağı silinsin mi? Bu geri alınamaz.")){LS.set("studio",null);LS.set("studio:"+(u?.id||"guest"),null);toast("Taslak temizlendi");setTimeout(()=>location.reload(),500)}}}><${Icon} n="trash" s=${14}/> Temizle</button><//>
   ${u&&!u.admin&&html`<${StRow} t="Hesabımı kalıcı olarak sil" d="App Store, Google Play, GDPR ve KVKK uyarınca hesabını ve kişisel verilerini kalıcı olarak silebilirsin."><button type="button" class="btn g s danger" onClick=${()=>{close();dispatchEvent(new Event("gm:delete-account"))}}><${Icon} n="trash" s=${14}/> Hesabımı Sil</button><//>`}`;
  case "fatura":if(!u)return needLogin;return html`
   <${StRow} t="Kredi bakiyen" d=${u.admin||u.unlimitedCredits?"Yönetici hesabın kredi ve kullanım kotalarından muaftır. Gerçek API kullanımı maliyet panelinde kaydedilir.":"Kredi, yalnızca bir üretim veya tasarım işlemi başarıyla tamamlandığında düşer. Antigravity · Neon Orkestra her adımı otomatik yönetir."}><span class="st-big"><${Icon} n="gem" s=${16}/> ${u.admin||u.unlimitedCredits?"Yönetici · Sınırsız":html`<${CountUp} v=${u.credits??0}/>`}</span><//>
   ${!(u.admin||u.unlimitedCredits)&&html`<${StRow} t="Kredi yükle" d="Kart ile anında ya da Havale/EFT ile. Krediler süresizdir."><button class="btn s" onClick=${()=>{close();dispatchEvent(new Event("gm:buy"))}}><${Icon} n="plus" s=${14}/> Kredi yükle</button><//>`}
   <${StRow} t="Arkadaşını davet et" d="Davet ettiğin kişi ilk uygulamasını yayınlayınca 50 kredi kazanırsın."><button class="btn g s" onClick=${async()=>{const l=location.origin+location.pathname+"?ref="+u.id;try{await navigator.clipboard.writeText(l);toast("Davet bağlantın kopyalandı")}catch(e){prompt("Davet bağlantın:",l)}}}><${Icon} n="gift" s=${14}/> Bağlantıyı kopyala</button><//>}
   ${window.__gmAccountBillingSection&&html`<${window.__gmAccountBillingSection} auth=${auth} go=${p=>{close();go(p)}} openPro=${()=>{close();dispatchEvent(new Event("gm:buy-pro"))}}/>`}`;
  case "kullanim":if(!u)return needLogin;{const sm=use&&use.summary;return html`
   ${!use?html`<p class="st-mut">Yükleniyor…</p>`:html`<div class="st-stats">${[["Bugün",sm.today],["7 gün",sm.week],["30 gün",sm.month]].map(([l,x])=>html`<div key=${l}><small>${l}</small><b>${x.s}</b><span>${x.n} işlem</span></div>`)}</div>
    ${sm.byKind.length>0&&html`<${StRow} t="Türe göre (30 gün)" col=${true}><div class="st-bars">${sm.byKind.map(k=>html`<div key=${k.kind}><span>${KL_USE[k.kind]||k.kind}</span><i style=${{"--w":Math.max(4,Math.round(k.s/Math.max(1,sm.month.s)*100))+"%"}}></i><b>${k.s}</b></div>`)}</div><//>`}
    <${StRow} t="Son işlemler" col=${true}>${use.usage.length?html`<div class="st-log">${use.usage.slice(0,8).map((x,i)=>html`<div key=${i}><span>${KL_USE[x.kind]||x.kind}</span><span>${u?.admin?shortModel(x.model||""):"Antigravity · Neon Orkestra"}</span><span>${new Date(x.created.replace(" ","T")+"Z").toLocaleString("tr-TR",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"})}</span><b>−${x.credits}</b></div>`)}</div>`:html`<p class="st-mut">Henüz işlem yok.</p>`}<//>
    <div class="st-save"><span style=${{flex:1}}></span><button class="btn g s" onClick=${()=>{close();dispatchEvent(new Event("gm:cr"))}}><${Icon} n="chart" s=${14}/> Canlı kredi paneli</button></div>`}`}
  case "yetenekler":return html`
   <${StRow} t="Asistan rehberi" d="“Benim için yap” bir şey başlatamazsa Oti açılır ve konuşarak ya da yazarak fikrini netleştirir ve hazır komut yazar."><${StSw} on=${gs.guide} set=${v=>gsSet({guide:v})} label="Asistan rehberi"/><//>
   <${StRow} t="Prompt motoru" d="Yazarken “Okuyor”, durunca gönderince ne olacağını ve kaç kredi harcanacağını gösterir. “tamam” gibi kısa mesajlar kod yazmayı başlatmaz."><${StSw} on=${gs.engine} set=${v=>gsSet({engine:v})} label="Prompt motoru"/><//>
   <${StRow} t="Akış ayrıntısı" d="Özet sonucu, Normal ilerlemeyi ve sonucu, Ayrıntılı ayrıca kontrol listesini gösterir. Çalışma özetini işlem adımlarından açabilirsin. Stüdyo’da ⌘/Ctrl+O ile değiştirilir."><div class="seg mini fl-seg">${FLOW_MODES.map(([k,l])=>html`<button type="button" key=${k} class=${(gs.flow||"normal")===k?"on":""} aria-pressed=${(gs.flow||"normal")===k} onClick=${()=>gsSet({flow:k})}>${l}</button>`)}</div><//>
   <${StRow} t="“Benim için yap” imleci" d="Hayalet imleç ekranda gezip adımları senin gözünün önünde tıklar. Kapalıysa aynı adımlar anında yapılır."><${StSw} on=${gs.ghost} set=${v=>gsSet({ghost:v})} label="Hayalet imleç"/><//>
   <${StRow} t="Oti" d="Yazış veya sesli görüşme başlat."><button class="btn g s" onClick=${()=>{close();setTimeout(()=>dispatchEvent(new CustomEvent("gm:dot-open")),200)}}>Oti’yi aç</button><//>`;
  case "baglantilar":return html`
   <${StRow} t="GitHub" d="Depolarını içe aktarmak ve projeleri GitHub'a göndermek için."><span class="st-val">${u&&u.github?html`<span class="ok">@${u.github}</span>`:"Bağlı değil"}</span><//>
   ${!!u?.admin&&html`<${StRow} t="Kendi yapay zekâ anahtarların" d="Kendi API anahtarını bağlarsan üretimlerde Gitmapp kredisi düşmez. Anahtarlar şifreli saklanır, bir daha gösterilmez."><button class="btn g s" onClick=${()=>{close();go("hesabim")}}><${Icon} n="key" s=${14}/> Anahtarları yönet</button><//>`}
   <${StRow} t="Uygulama bağlantıları" d="Ödeme, WhatsApp, harita, bulut kayıt gibi uygulamalarına eklenebilen hizmetler."><button class="btn g s" onClick=${()=>{close();go("baglantilar")}}><${Icon} n="plug" s=${14}/> Bağlantılar</button><//>`;
 }};
 return html`<${UiDialog} label="Ayarlar" width="920px" close=${close}><div class="st ag-settings">
  <header><button class="ib st-x" onClick=${close} aria-label="Kapat"><${Icon} n="x" s=${18}/></button><h2>Ayarlar</h2><${GuideLink} topic="ayarlar-paneli"/></header>
  <div class="ag-st-shell">
   <aside class="ag-st-rail">
    <label class="ag-st-search"><${Icon} n="search" s=${14}/><input type="search" aria-label="Ayarlarda ara" placeholder="Ayarlarda ara…" value=${stQuery} onInput=${e=>setStQuery(e.target.value)}/></label>
    <div class="ag-st-nav" role="tablist" aria-orientation="vertical" aria-label="Ayarlar bölümleri" onKeyDown=${e=>{
     if(!visibleTabs.length)return;
     const i=visibleTabs.findIndex(([key])=>key===tab);
     const next={ArrowUp:(i-1+visibleTabs.length)%visibleTabs.length,ArrowDown:(i+1)%visibleTabs.length,Home:0,End:visibleTabs.length-1}[e.key];
     if(next===undefined)return;
     e.preventDefault();setTab(visibleTabs[next][0]);e.currentTarget.children[next]?.focus();
    }}>${visibleTabs.map(([k,l,ic])=>html`<button key=${k} id=${"settings-"+k} type="button" role="tab" aria-controls="settings-body" tabindex=${tab===k?0:-1} aria-selected=${tab===k} class=${tab===k?"on":""} onClick=${()=>setTab(k)}><${Icon} n=${ic||"sliders"} s=${15}/><span>${l}</span></button>`)}</div>
    <div class="ag-st-rail-foot">
     <button type="button" class="ag-st-fb-link" onClick=${()=>{if(onOpenFeedback)onOpenFeedback();else{close();dispatchEvent(new Event("gm:feedback-open"))}}}><${Icon} n="messageSquare" s=${14}/><span>Geri bildirim gönder</span></button>
    </div>
   </aside>
   <div id="settings-body" class="ag-st-main st-body" role="tabpanel" aria-labelledby=${"settings-"+tab}><p class="st-intro">${ST_INTRO[tab]}</p>${body()}${tab==="profil"&&profileStatus&&html`<p class="st-profile-status" role=${profileStatus.error?"alert":"status"}>${profileStatus.text}</p>`}</div>
  </div>
 </div></${UiDialog}>`;
}

function track(type,o){if(!API_ON||!GS.analytics)return;o=o||{};api("POST","/api/events",{session_id:SID,type,query:o.query?String(o.query).slice(0,200):null,category:o.category||null,repo:o.repo||null,meta:o.meta||null}).catch(()=>{})}
addEventListener("gm:track",e=>{const d=e.detail||{};if(typeof d.name==="string"&&/^[a-z_]{2,40}$/.test(d.name))track(d.name,d.meta&&typeof d.meta==="object"?{query:String(d.meta.query||"").slice(0,80)}:{})});
const STORE_CATS2=[["is","💼","İş & Ofis"],["verimlilik","✅","Verimlilik"],["egitim","🎓","Eğitim"],["saglik","💪","Sağlık & Spor"],["eticaret","🛒","Alışveriş"],["yemek","🍽️","Yemek"],["oyun","🎮","Oyun"],["finans","💰","Finans"],["sosyal","💬","Sosyal"],["araclar","🛠️","Araçlar"],["diger","✨","Diğer"]];
const catLabel=id=>{const c=STORE_CATS2.find(x=>x[0]===id);return c?c[1]+" "+c[2]:"✨ Diğer"};
const EMOJIS=["✨","📅","💇","🍽️","☕","🛒","📦","💰","🧠","🎮","🎉","✅","🏋️","📚","🏥","🏠","🚗","🐾","🎵","📷","💬","🌱","⚽","🧾"];
const slugify2=s=>(s||"uygulama").toLowerCase().replace(/ı/g,"i").replace(/ğ/g,"g").replace(/ü/g,"u").replace(/ş/g,"s").replace(/ö/g,"o").replace(/ç/g,"c").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,40)||"uygulama";
const AppIcon=({emoji,color,size=56})=>html`<div style=${{width:size,height:size,borderRadius:size*.24,background:color||"#e4ff3d",color:lumHex(color||"#e4ff3d")>.55?"#111315":"#fff",display:"grid",placeItems:"center",fontSize:size*.52,flexShrink:0,boxShadow:"0 4px 14px #0006"}}>${symbolIcon(emoji||"✨",Math.round(size*.56))}</div>`;

function useAuth(apiOn){
 const [user,setUser]=useState(null),[phase,setPhase]=useState("checking"),[entry,setEntry]=useState(0);const generation=useRef(0);
 const refresh=useCallback(()=>{
  const id=++generation.current,token=TOK.get();
  if(!apiOn||!token){setUser(null);setPhase(token?"checking":"ready");return}
  setPhase("checking");
  api("GET","/api/auth/me").then(j=>{if(id!==generation.current||token!==TOK.get())return;setUser(j.user);if(!j.user)TOK.set("");setPhase("ready")})
   .catch(()=>{if(id===generation.current){setUser(null);setPhase("error")}});
 },[apiOn]);
 useEffect(()=>{
  refresh();
  const sync=e=>{if(e.key==="gms_tok"||e.key===null)refresh()};
  const rejected=e=>{if(e.detail===401)TOK.set("");refresh()};
  addEventListener("storage",sync);addEventListener("gm:admin-session",rejected);
  return()=>{generation.current++;removeEventListener("storage",sync);removeEventListener("gm:admin-session",rejected)};
 },[refresh]);
 return {user,phase,entry,refresh,patch:p=>setUser(u=>u?{...u,...p}:u),
  login:(t,u)=>{generation.current++;workspaceForgetTab(u?.id||"guest");TOK.set(t);setEntry(n=>n+1);setUser(u);setPhase("ready")},
  logout:()=>{generation.current++;workspaceForgetTab(user?.id||"guest");workspaceForgetTab("guest");LS.del("claimDraft");TOK.set("");setEntry(n=>n+1);setUser(null);setPhase("ready")}};
}
function AuthBox({auth,health,toast,onDone,title,reason,initMode,adminOnly=false,returnTo}){
 const [mode,setMode]=useState(initMode||"giris");const [email,setEmail]=useState("");const [pw,setPw]=useState("");const [name,setName]=useState("");const [consent,setConsent]=useState(false);const [busy,setBusy]=useState(false),[error,setError]=useState("");
 const [welcome,setWelcome]=useState(null);
 useEffect(()=>{
  if(mode!=="kayit"||adminOnly)return;
  let active=true;
  const ref=LS.get("ref","");
  (ref?api("GET","/api/invite/info?ref="+encodeURIComponent(ref)).then(j=>({signupCredits:j.credits,invited:j.valid})):api("GET","/api/billing")).then(({signupCredits,invited})=>{
   if(active&&Number.isSafeInteger(signupCredits))setWelcome(invited?{n:signupCredits,invited:true}:signupCredits);
  }).catch(()=>{if(active)setWelcome(null)});
  return()=>{active=false};
 },[mode,adminOnly]);
 const [sent,setSent]=useState(null);
 async function forgot(e){e.preventDefault();if(busy)return;setBusy(true);setError("");try{const j=await api("POST","/api/auth/forgot",{email});setSent(j.mail===false?"nomail":"ok")}catch(er){setError(er.message)}setBusy(false)}
 if(mode==="unuttum")return html`<div><h2 class="auth-h">Şifreni sıfırla</h2><p class="auth-s">E-posta adresini yaz; şifre sıfırlama bağlantısı gönderelim.</p>
  ${sent?html`<div class="mail-ok" role="status"><${Icon} n="mail" s=${22}/><p>${sent==="nomail"?"E-posta gönderimi şu an kapalı. Lütfen destek ile iletişime geç.":html`<b>${email}</b> adresine kayıtlı bir hesap varsa sıfırlama bağlantısı gönderdik. Gelen kutunu ve gereksiz klasörünü kontrol et; bağlantı 1 saat geçerli.`}</p></div>`:html`<form onSubmit=${forgot} style=${{display:"flex",flexDirection:"column",gap:9}}><input class="in" type="email" autocomplete="username" aria-label="E-posta" required placeholder="E-posta" value=${email} onInput=${e=>setEmail(e.target.value)}/>${error&&html`<p role="alert">${error}</p>`}<button class="btn" disabled=${busy}>${busy?"Gönderiliyor…":"Bağlantıyı gönder"}</button></form>`}
  <p style=${{color:"var(--mut)",fontSize:12.5,marginTop:10}}><a href="#" onClick=${e=>{e.preventDefault();setMode("giris");setSent(null)}}>Girişe dön</a></p></div>`;
 async function go(e){e.preventDefault();if(busy)return;if(mode==="kayit"&&!consent){setError("Devam etmek için Kullanım Koşulları ve Gizlilik/KVKK metinlerini onaylayın.");return}setBusy(true);setError("");try{const j=await api("POST",mode==="kayit"?"/api/auth/register":"/api/auth/login",{email,password:pw,name,ref:LS.get("ref","")||undefined,...(mode==="kayit"?{termsAccepted:true,termsVersion:"2026-12-18",privacyVersion:"2026-12-18"}:{})});if(adminOnly&&!j.user.admin)throw new Error("Bu hesabın yönetici yetkisi yok.");auth.login(j.token,j.user);toast("Hoş geldiniz!");onDone&&onDone()}catch(er){setError(er.message)}setBusy(false)}
 const oauth=p=>{const r=LS.get("ref","");return API+"/api/auth/oauth/"+p+"/start"+(/^[A-Za-z0-9]{12}$/.test(r)?"?ref="+r:"")};
 return html`<div>
  <h2 class="auth-h">${title||(mode==="kayit"?"Hesap oluştur":"Tekrar hoş geldin")}</h2><p class="auth-s">${mode==="kayit"?(welcome?.invited?"Davetle geldin · "+welcome.n+" kredi hediye · kredi kartı gerekmez":welcome>0?welcome+" kredi hediye · kredi kartı gerekmez":"Kredi kartı gerekmez"):"Projelerine kaldığın yerden devam et"}</p>
  ${reason&&html`<p class="sub" style=${{margin:"0 0 14px"}}>${reason}</p>`}
  ${(health.google||health.github)&&html`<div class="oauthb">
   ${health.google&&html`<a class="oa" href=${health.google?oauth("google"):"#"} onClick=${()=>LS.set("afterAuth",returnTo||location.hash.slice(1)||"studio")}><svg width="18" height="18" viewBox="0 0 24 24"><path fill="#4285F4" d="M22.6 12.3c0-.8-.1-1.5-.2-2.3H12v4.3h5.9a5 5 0 0 1-2.2 3.3v2.7h3.6c2.1-1.9 3.3-4.8 3.3-8z"/><path fill="#34A853" d="M12 23c3 0 5.5-1 7.3-2.7l-3.6-2.7c-1 .7-2.2 1-3.7 1-2.9 0-5.3-1.9-6.2-4.5H2.1v2.8A11 11 0 0 0 12 23z"/><path fill="#FBBC05" d="M5.8 14.1a6.6 6.6 0 0 1 0-4.2V7.1H2.1a11 11 0 0 0 0 9.8z"/><path fill="#EA4335" d="M12 5.4c1.6 0 3.1.6 4.2 1.7l3.2-3.2A11 11 0 0 0 2.1 7.1l3.7 2.8C6.7 7.3 9.1 5.4 12 5.4z"/></svg> Google ile devam et</a>`}
   ${health.github&&html`<a class="oa" href=${health.github?oauth("github"):"#"} onClick=${()=>LS.set("afterAuth",returnTo||location.hash.slice(1)||"studio")}><${Icon} n="code" s=${17}/> GitHub ile devam et</a>`}
   <div class="oa-or"><span>ya da e-posta ile</span></div></div>`}
  ${!health.google&&auth.user?.admin&&html`<p class="sub" style=${{margin:"0 0 10px"}}>Google girişi kapalı · <a href="#google-ayar" onClick=${()=>onDone&&onDone()}>Yönetim › Google & Workspace</a></p>`}
  <form onSubmit=${go} style=${{display:"flex",flexDirection:"column",gap:9}}>
   ${mode==="kayit"&&html`<input class="in" placeholder="Adın" aria-label="Adın" autocomplete="name" value=${name} onInput=${e=>setName(e.target.value)}/>`}
   <input class="in" type="email" autocomplete="username" aria-label="E-posta" required placeholder="E-posta" value=${email} onInput=${e=>setEmail(e.target.value)}/>
   <input class="in" type="password" autocomplete=${mode==="kayit"?"new-password":"current-password"} aria-label="Şifre" required minLength=${mode==="kayit"?8:1} placeholder=${mode==="kayit"?"Şifre (en az 8 karakter)":"Şifre"} value=${pw} onInput=${e=>setPw(e.target.value)}/>
   ${mode==="kayit"&&html`<label class="gm-consent-row"><input type="checkbox" aria-label="Kullanım Koşulları, Gizlilik ve KVKK onayı" checked=${consent} onChange=${e=>setConsent(e.target.checked)}/><span><a href="yasal/#kullanim-kosullari" target="_blank" rel="noopener">Kullanım Koşulları</a>, <a href="yasal/#gizlilik" target="_blank" rel="noopener">Gizlilik Politikası</a> ve <a href="yasal/#kvkk" target="_blank" rel="noopener">KVKK</a> metnini kabul ediyorum.</span></label>`}
   ${error&&html`<p role="alert">${error}</p>`}<button class="btn" disabled=${busy||(mode==="kayit"&&!consent)}>${busy?"Bekleyin…":mode==="kayit"?"Hesap oluştur":"Giriş yap"}</button></form>${mode==="giris"&&!adminOnly&&html`<p style=${{fontSize:12.5,margin:"8px 0 0"}}><a href="#" onClick=${e=>{e.preventDefault();setMode("unuttum");setError("")}}>Şifremi unuttum</a></p>`}
  ${!adminOnly&&html`<p style=${{color:"var(--mut)",fontSize:12.5,marginTop:10}}>${mode==="kayit"?html`Hesabınız var mı? <a href="#" onClick=${e=>{e.preventDefault();setMode("giris")}}>Giriş yapın</a>`:html`Hesabınız yok mu? <a href="#" onClick=${e=>{e.preventDefault();setMode("kayit")}}>Ücretsiz oluşturun</a>`}</p>`}</div>`;
}
function ResetBox({token,auth,toast,close}){const [pw,setPw]=useState(""),[pw2,setPw2]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState("");
 async function go(e){e.preventDefault();if(pw!==pw2){setError("Şifreler aynı değil");return}setBusy(true);setError("");try{const j=await api("POST","/api/auth/reset",{token,password:pw});auth.login(j.token,j.user);toast("Şifren değiştirildi, giriş yapıldı");close()}catch(er){setError(er.message)}setBusy(false)}
 return html`<div><h2 class="auth-h">Yeni şifre belirle</h2><p class="auth-s">En az 8 karakter. Diğer cihazlardaki oturumlar kapatılacak.</p>
  <form onSubmit=${go} style=${{display:"flex",flexDirection:"column",gap:9}}><input class="in" type="password" autocomplete="new-password" aria-label="Yeni şifre" required minLength="8" placeholder="Yeni şifre" value=${pw} onInput=${e=>setPw(e.target.value)}/><input class="in" type="password" autocomplete="new-password" aria-label="Yeni şifre (tekrar)" required minLength="8" placeholder="Yeni şifre (tekrar)" value=${pw2} onInput=${e=>setPw2(e.target.value)}/>
  ${error&&html`<p role="alert">${error}</p>`}<button class="btn" disabled=${busy}>${busy?"Kaydediliyor…":"Şifreyi değiştir"}</button></form></div>`}
const Modal=({close,children,w=440})=>{useEffect(()=>{const k=e=>{if(e.key==="Escape"){e.preventDefault();close()}};addEventListener("keydown",k,true);return()=>removeEventListener("keydown",k,true)},[close]);return html`<div class="drawer" style=${{justifyContent:"center",alignItems:"center",padding:16}} onClick=${close}><div class="box" role="dialog" aria-modal="true" style=${{width:"100%",maxWidth:w,maxHeight:"92vh",overflow:"auto",padding:22,margin:0,position:"relative"}} onClick=${e=>e.stopPropagation()}><button class="btn g s" aria-label="Kapat" style=${{position:"absolute",right:12,top:12}} onClick=${close}>✕</button>${children}</div></div>`};

// v6.19.1 — Kredi harcamadan başla: sektör kataloğundaki (catalog/sector-studio) hazır uygulamalar; id = sektör numarası
const FREE_STARTS=[{id:96,e:"🍽️",n:"Restoran ve kafe",d:"Menü ve masa ayırtma"},{id:58,e:"🥐",n:"Fırın ve pastane",d:"Özel pasta siparişi"},{id:25,e:"🦷",n:"Diş kliniği",d:"Randevu takvimi"},{id:29,e:"🐾",n:"Veteriner",d:"Muayene ve bakım"},
 {id:97,e:"🏋️",n:"Spor ve fitness",d:"Ders ve katılım"},{id:74,e:"🏠",n:"Emlak ofisi",d:"İlan ve gösterim"},{id:94,e:"🛎️",n:"Otel ve pansiyon",d:"Oda ve rezervasyon"},{id:61,e:"🛍️",n:"Online mağaza",d:"Ürün ve sepet"}];
const START_CHIPS={
 app:[["calendar","Randevu","Müşterilerin hizmet ve saat seçip randevu alabildiği, benim de günlük randevuları yönetebildiğim bir uygulama"],["chart","Dashboard","Satış, sipariş ve müşteri verilerini KPI kartları, grafikler ve filtrelenebilir tabloyla gösteren bir yönetim paneli"],["userRound","Müşteri portalı","Müşterilerin giriş yapıp siparişlerini, faturalarını ve destek taleplerini takip ettiği bir müşteri portalı"],["wrench","Dahili araç","Ekibimin iş taleplerini oluşturup atadığı, durumunu güncellediği ve raporladığı bir dahili iş takip aracı"],["package","Stok & sipariş","Ürün listesi, stok adedi, kritik stok uyarısı ve günlük satış kaydı olan bir stok uygulaması"]],
 site:[["rocket","Landing page","Ürünüm için güçlü bir başlık, özellikler, fiyatlandırma, müşteri yorumları ve kayıt formu olan bir tanıtım sayfası"],["globe","Kurumsal site","Şirketim için hizmetler, ekip, referanslar, SSS ve iletişim formu olan kurumsal bir web sitesi"],["image","Portfolyo","İşlerimi galeri halinde sergilediğim, hakkımda ve iletişim bölümü olan şık bir portfolyo sitesi"],["book","Blog","Kategorili yazılar, arama ve öne çıkan içerikler olan sade bir blog sitesi"],["card","Satış sayfası","Tek ürün için fayda odaklı anlatım, sık sorulan sorular ve satın al düğmesi olan bir satış sayfası"]],
 game:[["zap","Arcade","Giderek hızlanan seviyeleri, puan ve can sistemi olan renkli bir arcade oyunu"],["brain","Bilgi yarışması","Süre tutan, can hakkı ve puan tablosu olan eğlenceli bir bilgi yarışması"],["grid","Bulmaca","Eşleştirme ve kaydırma mekaniği olan, seviyeleri zorlaşan bir bulmaca oyunu"],["gamepad","Platform","Zıplama, toplanabilir altınlar ve engeller içeren yan kaydırmalı bir platform oyunu"]]};
const TEMPLATES=[["💇","Kuaför randevu","Kuaför salonum için müşterilerin hizmet, personel ve saat seçip randevu alabildiği; benim de günlük randevuları listeleyip iptal edebildiğim bir uygulama"],["🍽️","QR menü","Kafem için kategorili, fiyatlı dijital menü; ürün arama ve masa numarasıyla sipariş notu bırakma olsun"],["💰","Bütçe takibi","Aylık gelir ve giderlerimi kategorilere göre girip pasta grafikle görebileceğim kişisel bütçe uygulaması"],["🧠","Bilgi yarışması","Genel kültür soruları soran, 15 saniye süre tutan, can hakkı ve puan tablosu olan eğlenceli bir quiz oyunu"],["✅","Görev panosu","Yapılacak, Yapılıyor, Bitti sütunlu; öncelik ve son tarih etiketli kanban görev panosu"],["🎉","Düğün daveti","Düğün davetiyesi sayfası: geri sayım, tarih-yer bilgisi, harita bağlantısı ve katılım (LCV) formu"],["📦","Stok takibi","Küçük dükkanım için ürün listesi, stok adedi, kritik stok uyarısı ve günlük satış kaydı olan uygulama"],["🏋️","Antrenman günlüğü","Egzersiz, set, tekrar ve ağırlık kaydedip haftalık ilerlememi grafikle gösteren spor günlüğü"],["🐍","Yılan oyunu","Klasik yılan oyunu: ok tuşları ve kaydırma ile kontrol, giderek hızlanan seviyeler, en yüksek skor tablosu","game"],["🧱","Blok kırma","Raket ve top ile renkli blokları kırdığın arcade oyunu; güçlendirmeler, 3 can ve seviyeler","game"],["🍕","Pizzacı sitesi","Mahalle pizzacısı için menü, kampanyalar, galeri, çalışma saatleri ve WhatsApp sipariş butonu olan tanıtım sitesi","site"],["🧑‍⚕️","Klinik sitesi","Diş kliniği için hizmetler, doktorlar, hasta yorumları, SSS ve randevu talep formu olan kurumsal web sitesi","site"],
 // v9.28.0 — Titreşim ve sağlık başlangıçları (Pulsr ve FBT Pods fikirlerinden; veriler cihazda kalır)
 ["🌬️","Titreşimli nefes koçu","4 saniye nefes al, 4 saniye tut, 4 saniye ver ritmini büyüyüp küçülen bir daireyle gösteren ve her geçişte telefonu yumuşakça titreştiren nefes koçu; süre seçimi, titreşim aç/kapat ve günlük seri sayacı olsun","app","saglik"],
 ["🌙","Uyku ve toparlanma koçu","Uyku saatimi, dinlenik nabzımı, adımlarımı ve antrenman eforumu girdiğim; her sabah kendi 30 günlük ortalamama göre 0-100 toparlanma puanı veren, puanı neyin etkilediğini açıklayan ve 7/30 günlük grafik gösteren uygulama; veriler yalnız telefonumda kalsın","app","saglik"],
 ["💧","Su ve ilaç hatırlatıcı","Günlük su hedefimi bardak bardak işaretlediğim ve ilaçlarımı saatleriyle eklediğim; zamanı gelince bildirim ve kısa titreşimle hatırlatan, alındı diye işaretlediğim ve haftalık uyum grafiği gösteren uygulama","app","saglik"],
 ["🙂","Ruh hali ve nabız günlüğü","Her gün ruh halimi emojiyle, nabzımı ve kısa bir notu girdiğim; alkol, geç kahve, spor gibi alışkanlıkları işaretleyip ertesi güne etkisini grafikle gösteren günlük uygulaması","app","saglik"],
 ["📱","Eğ ve kaç","Telefonu sağa sola eğerek kontrol edilen bir kaçış oyunu: masaüstünde ok tuşları, engele yaklaşınca kısa titreşim, çarpınca güçlü titreşim, giderek hızlanan engeller ve en yüksek skor","game","saglik"]];
const STEPS=[[0,"Fikrinizi anlıyorum"],[5,"Ekranları tasarlıyorum"],[14,"Kodu yazıyorum"],[35,"Son dokunuşları yapıyorum"],[70,"Neredeyse bitti, biraz sabır"]];

/* ================= v3.2 — STÜDYO ARAYÜZ KİTİ (ikonlar, akış, efektler) ================= */
// Çizgi ikonlar (24px ızgara, 1.75 çizgi) — Lucide tarzı, ISC lisanslı biçimlerden uyarlandı
/* BEGIN shared icons */
/* Lucide icons, ISC License, https://lucide.dev (tools/icons/LICENSE-Lucide.txt) */
const ICON_SVG={"minus": "<path d=\"M5 12h14\"/>", "pause": "<rect x=\"6\" y=\"5\" width=\"4\" height=\"14\" rx=\"1\"/><rect x=\"14\" y=\"5\" width=\"4\" height=\"14\" rx=\"1\"/>", "upload": "<path d=\"M12 15V3\"/><path d=\"m7 8 5-5 5 5\"/><path d=\"M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4\"/>", "alert": "<path d=\"m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3\"/><path d=\"M12 9v4\"/><path d=\"M12 17h.01\"/>", "apps": "<rect width=\"7\" height=\"7\" x=\"3\" y=\"3\" rx=\"1\"/><rect width=\"7\" height=\"7\" x=\"14\" y=\"3\" rx=\"1\"/><rect width=\"7\" height=\"7\" x=\"14\" y=\"14\" rx=\"1\"/><rect width=\"7\" height=\"7\" x=\"3\" y=\"14\" rx=\"1\"/>", "area": "<path d=\"m12 8 6-3-6-3v10\"/><path d=\"m8 11.99-5.5 3.14a1 1 0 0 0 0 1.74l8.5 4.86a2 2 0 0 0 2 0l8.5-4.86a1 1 0 0 0 0-1.74L16 12\"/><path d=\"m6.49 12.85 11.02 6.3\"/><path d=\"M17.51 12.85 6.5 19.15\"/>", "arrow": "<path d=\"M7 7h10v10\"/><path d=\"M7 17 17 7\"/>", "arrowRight": "<path d=\"M5 12h14\"/><path d=\"m12 5 7 7-7 7\"/>", "arrowUp": "<path d=\"m5 12 7-7 7 7\"/><path d=\"M12 19V5\"/>", "automation": "<rect width=\"8\" height=\"8\" x=\"3\" y=\"3\" rx=\"2\"/><path d=\"M7 11v4a2 2 0 0 0 2 2h4\"/><rect width=\"8\" height=\"8\" x=\"13\" y=\"13\" rx=\"2\"/>", "bag": "<path d=\"M16 10a4 4 0 0 1-8 0\"/><path d=\"M3.103 6.034h17.794\"/><path d=\"M3.4 5.467a2 2 0 0 0-.4 1.2V20a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6.667a2 2 0 0 0-.4-1.2l-2-2.667A2 2 0 0 0 17 2H7a2 2 0 0 0-1.6.8z\"/>", "bed": "<path d=\"M2 20v-8a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v8\"/><path d=\"M4 10V6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v4\"/><path d=\"M12 4v6\"/><path d=\"M2 18h20\"/>", "bell": "<path d=\"M10.268 21a2 2 0 0 0 3.464 0\"/><path d=\"M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326\"/>", "bolt": "<path d=\"M15.914 4a1.5 1.5 0 00-2.474-1.561l-9 9A1.5 1.5 0 005.5 14h4.002a.5.5 0 01.471.666L8.086 20a1.5 1.5 0 002.475 1.56l9-9A1.5 1.5 0 0018.5 10h-3.997a.5.5 0 01-.472-.667z\"/>", "bookmark": "<path d=\"M17 3a2 2 0 0 1 2 2v15a1 1 0 0 1-1.496.868l-4.512-2.578a2 2 0 0 0-1.984 0l-4.512 2.578A1 1 0 0 1 5 20V5a2 2 0 0 1 2-2z\"/>", "bookmarkOn": "<path d=\"M17 3a2 2 0 0 1 2 2v15a1 1 0 0 1-1.496.868l-4.512-2.578a2 2 0 0 0-1.984 0l-4.512 2.578A1 1 0 0 1 5 20V5a2 2 0 0 1 2-2z\"/><path d=\"m9 10 2 2 4-4\"/>", "bot": "<path d=\"M12 8V4H8\"/><rect width=\"16\" height=\"12\" x=\"4\" y=\"8\" rx=\"2\"/><path d=\"M2 14h2\"/><path d=\"M20 14h2\"/><path d=\"M15 13v2\"/><path d=\"M9 13v2\"/>", "box": "<path d=\"M11 21.73a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73z\"/><path d=\"M12 22V12\"/><polyline points=\"3.29 7 12 12 20.71 7\"/><path d=\"m7.5 4.27 9 5.15\"/>", "brain": "<path d=\"M12 18V5\"/><path d=\"M15 13a4.17 4.17 0 01-3-4 4.17 4.17 0 01-3 4\"/><path d=\"M17.707 6.294A3 3 0 1012 5a3 3 0 10-5.707 1.294\"/><path d=\"M17.996 5.125a4 4 0 012.526 5.77\"/><path d=\"M18 18a4 4 0 002-7.465\"/><path d=\"M19.967 17.482a4 4 0 11-7.967.517 4 4 0 11-7.967-.517\"/><path d=\"M6 18a4 4 0 01-2-7.465\"/><path d=\"M6.004 5.125a4 4 0 00-2.526 5.77\"/>", "briefcase": "<path d=\"M16 20V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16\"/><rect width=\"20\" height=\"14\" x=\"2\" y=\"6\" rx=\"2\"/>", "cal": "<path d=\"M8 2v3\"/><path d=\"M16 2v3\"/><rect x=\"3\" y=\"3\" width=\"18\" height=\"18\" rx=\"2\"/><path d=\"M3 9h18\"/><path d=\"M8 13h.01\"/><path d=\"M12 13h.01\"/><path d=\"M16 13h.01\"/><path d=\"M8 17h.01\"/><path d=\"M12 17h.01\"/><path d=\"M16 17h.01\"/>", "calendar": "<path d=\"M8 2v3\"/><path d=\"M16 2v3\"/><rect x=\"3\" y=\"3\" width=\"18\" height=\"18\" rx=\"2\"/><path d=\"M3 9h18\"/>", "camera": "<path d=\"M13.997 4a2 2 0 0 1 1.76 1.05l.486.9A2 2 0 0 0 18.003 7H20a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h1.997a2 2 0 0 0 1.759-1.048l.489-.904A2 2 0 0 1 10.004 4z\"/><circle cx=\"12\" cy=\"13\" r=\"3\"/>", "camera2": "<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"m14.31 8 5.74 9.94\"/><path d=\"M9.69 8h11.48\"/><path d=\"m7.38 12 5.74-9.94\"/><path d=\"M9.69 16 3.95 6.06\"/><path d=\"M14.31 16H2.83\"/><path d=\"m16.62 12-5.74 9.94\"/>", "cap": "<path d=\"M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0z\"/><path d=\"M22 10v6\"/><path d=\"M6 12.5V16a6 3 0 0 0 12 0v-3.5\"/>", "card": "<rect width=\"20\" height=\"14\" x=\"2\" y=\"5\" rx=\"2\"/><line x1=\"2\" x2=\"22\" y1=\"10\" y2=\"10\"/><path d=\"M6 14h2\"/>", "cardPay": "<path d=\"M3 11h3.75a2 2 0 0 1 1.6.8l.45.6a4 4 0 0 0 6.4 0l.45-.6a2 2 0 0 1 1.6-.8H21\"/><path d=\"M3 7h18\"/><rect x=\"3\" y=\"3\" width=\"18\" height=\"18\" rx=\"2\"/>", "chart": "<path d=\"M3 3v16a2 2 0 0 0 2 2h16\"/><path d=\"M7 16c.5-2 1.5-7 4-7 2 0 2 3 4 3 2.5 0 4.5-5 5-7\"/>", "chat": "<path d=\"M2.992 16.342a2 2 0 0 1 .094 1.167l-1.065 3.29a1 1 0 0 0 1.236 1.168l3.413-.998a2 2 0 0 1 1.099.092 10 10 0 1 0-4.777-4.719\"/>", "check": "<path d=\"M20 6 9 17l-5-5\"/>", "chevDown": "<path d=\"m6 9 6 6 6-6\"/>", "chevLeft": "<path d=\"m15 18-6-6 6-6\"/>", "chevRight": "<path d=\"m9 18 6-6-6-6\"/>", "clinic": "<path d=\"M11 2v2\"/><path d=\"M5 2v2\"/><path d=\"M5 3H4a2 2 0 0 0-2 2v4a6 6 0 0 0 12 0V5a2 2 0 0 0-2-2h-1\"/><path d=\"M8 15a6 6 0 0 0 12 0v-3\"/><circle cx=\"20\" cy=\"10\" r=\"2\"/>", "clock": "<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"M12 6v6l4 2\"/>", "code": "<path d=\"m16 18 6-6-6-6\"/><path d=\"m8 6-6 6 6 6\"/>", "cog": "<path d=\"M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915\"/><circle cx=\"12\" cy=\"12\" r=\"3\"/>", "command": "<path d=\"M15 6v12a3 3 0 1 0 3-3H6a3 3 0 1 0 3 3V6a3 3 0 1 0-3 3h12a3 3 0 1 0-3-3\"/>", "compass": "<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"m16.24 7.76-1.804 5.411a2 2 0 0 1-1.265 1.265L7.76 16.24l1.804-5.411a2 2 0 0 1 1.265-1.265z\"/>", "copy": "<rect width=\"14\" height=\"14\" x=\"8\" y=\"8\" rx=\"2\" ry=\"2\"/><path d=\"M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2\"/>", "coverage": "<path d=\"M12 13v7a2 2 0 0 0 4 0\"/><path d=\"M12 2v2\"/><path d=\"M20.992 13a1 1 0 0 0 .97-1.274 10.284 10.284 0 0 0-19.923 0A1 1 0 0 0 3 13z\"/>", "cpu": "<path d=\"M12 20v2\"/><path d=\"M12 2v2\"/><path d=\"M17 20v2\"/><path d=\"M17 2v2\"/><path d=\"M2 12h2\"/><path d=\"M2 17h2\"/><path d=\"M2 7h2\"/><path d=\"M20 12h2\"/><path d=\"M20 17h2\"/><path d=\"M20 7h2\"/><path d=\"M7 20v2\"/><path d=\"M7 2v2\"/><rect x=\"4\" y=\"4\" width=\"16\" height=\"16\" rx=\"2\"/><rect x=\"8\" y=\"8\" width=\"8\" height=\"8\" rx=\"1\"/>", "cursor": "<path d=\"M4.037 4.688a.495.495 0 0 1 .651-.651l16 6.5a.5.5 0 0 1-.063.947l-6.124 1.58a2 2 0 0 0-1.438 1.435l-1.579 6.126a.5.5 0 0 1-.947.063z\"/>", "db": "<ellipse cx=\"12\" cy=\"5\" rx=\"9\" ry=\"3\"/><path d=\"M3 5V19A9 3 0 0 0 21 19V5\"/><path d=\"M3 12A9 3 0 0 0 21 12\"/>", "device": "<rect width=\"14\" height=\"20\" x=\"5\" y=\"2\" rx=\"2\" ry=\"2\"/><path d=\"M12 18h.01\"/>", "dining": "<path d=\"m16 2-2.3 2.3a3 3 0 0 0 0 4.2l1.8 1.8a3 3 0 0 0 4.2 0L22 8\"/><path d=\"M15 15 3.3 3.3a4.2 4.2 0 0 0 0 6l7.3 7.3c.7.7 2 .7 2.8 0L15 15Zm0 0 7 7\"/><path d=\"m2.1 21.8 6.4-6.3\"/><path d=\"m19 5-7 7\"/>", "dl": "<path d=\"M12 15V3\"/><path d=\"M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4\"/><path d=\"m7 10 5 5 5-5\"/>", "dot": "<circle cx=\"12\" cy=\"12\" r=\"6\"/>", "download": "<path d=\"M12 15V3\"/><path d=\"M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4\"/><path d=\"m7 10 5 5 5-5\"/>", "edit": "<path d=\"M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z\"/><path d=\"m15 5 4 4\"/>", "expand": "<path d=\"M15 3h6v6\"/><path d=\"m21 3-7 7\"/><path d=\"m3 21 7-7\"/><path d=\"M9 21H3v-6\"/>", "external": "<path d=\"M15 3h6v6\"/><path d=\"M10 14 21 3\"/><path d=\"M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6\"/>", "eye": "<path d=\"M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0\"/><circle cx=\"12\" cy=\"12\" r=\"3\"/>", "file": "<path d=\"M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z\"/><path d=\"M14 2v5a1 1 0 0 0 1 1h5\"/><path d=\"M10 9H8\"/><path d=\"M16 13H8\"/><path d=\"M16 17H8\"/>", "flame": "<path d=\"M12 3q1 4 4 6.5t3 5.5a1 1 0 0 1-14 0 5 5 0 0 1 1-3 1 1 0 0 0 5 0c0-2-1.5-3-1.5-5q0-2 2.5-4\"/>", "floor": "<path d=\"M12 10h.01\"/><path d=\"M12 14h.01\"/><path d=\"M12 6h.01\"/><path d=\"M16 10h.01\"/><path d=\"M16 14h.01\"/><path d=\"M16 6h.01\"/><path d=\"M8 10h.01\"/><path d=\"M8 14h.01\"/><path d=\"M8 6h.01\"/><path d=\"M9 22v-3a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v3\"/><rect x=\"4\" y=\"2\" width=\"16\" height=\"20\" rx=\"2\"/>", "folder": "<path d=\"M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z\"/>", "gamepad": "<line x1=\"6\" x2=\"10\" y1=\"11\" y2=\"11\"/><line x1=\"8\" x2=\"8\" y1=\"9\" y2=\"13\"/><line x1=\"15\" x2=\"15.01\" y1=\"12\" y2=\"12\"/><line x1=\"18\" x2=\"18.01\" y1=\"10\" y2=\"10\"/><path d=\"M17.32 5H6.68a4 4 0 0 0-3.978 3.59c-.006.052-.01.101-.017.152C2.604 9.416 2 14.456 2 16a3 3 0 0 0 3 3c1 0 1.5-.5 2-1l1.414-1.414A2 2 0 0 1 9.828 16h4.344a2 2 0 0 1 1.414.586L17 18c.5.5 1 1 2 1a3 3 0 0 0 3-3c0-1.545-.604-6.584-.685-7.258-.007-.05-.011-.1-.017-.151A4 4 0 0 0 17.32 5z\"/>", "gem": "<path d=\"M10.5 3 8 9l4 13 4-13-2.5-6\"/><path d=\"M17 3a2 2 0 0 1 1.6.8l3 4a2 2 0 0 1 .013 2.382l-7.99 10.986a2 2 0 0 1-3.247 0l-7.99-10.986A2 2 0 0 1 2.4 7.8l2.998-3.997A2 2 0 0 1 7 3z\"/><path d=\"M2 9h20\"/>", "gift": "<path d=\"M12 7v14\"/><path d=\"M20 11v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-8\"/><path d=\"M7.5 7a1 1 0 0 1 0-5A4.8 8 0 0 1 12 7a4.8 8 0 0 1 4.5-5 1 1 0 0 1 0 5\"/><rect x=\"3\" y=\"7\" width=\"18\" height=\"4\" rx=\"1\"/>", "globe": "<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20\"/><path d=\"M2 12h20\"/>", "grid": "<rect width=\"7\" height=\"7\" x=\"3\" y=\"3\" rx=\"1\"/><rect width=\"7\" height=\"7\" x=\"14\" y=\"3\" rx=\"1\"/><rect width=\"7\" height=\"7\" x=\"14\" y=\"14\" rx=\"1\"/><rect width=\"7\" height=\"7\" x=\"3\" y=\"14\" rx=\"1\"/>", "hammer": "<path d=\"m15 12-9.373 9.373a1 1 0 0 1-3.001-3L12 9\"/><path d=\"m18 15 4-4\"/><path d=\"m21.5 11.5-1.914-1.914A2 2 0 0 1 19 8.172v-.344a2 2 0 0 0-.586-1.414l-1.657-1.657A6 6 0 0 0 12.516 3H9l1.243 1.243A6 6 0 0 1 12 8.485V10l2 2h1.172a2 2 0 0 1 1.414.586L18.5 14.5\"/>", "headphones": "<path d=\"M3 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a9 9 0 0 1 18 0v7a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3\"/>", "heart": "<path d=\"M2 9.5a5.5 5.5 0 0 1 9.591-3.676.56.56 0 0 0 .818 0A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.492 5.313a2 2 0 0 1-3 .019L5 15c-1.5-1.5-3-3.2-3-5.5\"/>", "help": "<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"M9 9.5a3 2.5 0 016 0c0 2-2 2-3 3.5\"/><path d=\"M12 17h.01\"/>", "history": "<path d=\"M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8\"/><path d=\"M3 3v5h5\"/><path d=\"M12 7v5l4 2\"/>", "home": "<path d=\"M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8\"/><path d=\"M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z\"/>", "image": "<rect width=\"18\" height=\"18\" x=\"3\" y=\"3\" rx=\"2\" ry=\"2\"/><circle cx=\"9\" cy=\"9\" r=\"2\"/><path d=\"m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21\"/>", "inbox": "<polyline points=\"22 12 16 12 14 15 10 15 8 12 2 12\"/><path d=\"M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z\"/>", "kanban": "<rect width=\"18\" height=\"18\" x=\"3\" y=\"3\" rx=\"2\"/><path d=\"M8 7v7\"/><path d=\"M12 7v4\"/><path d=\"M16 7v9\"/>", "key": "<path d=\"M2.586 17.414A2 2 0 0 0 2 18.828V21a1 1 0 0 0 1 1h3a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h1a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h.172a2 2 0 0 0 1.414-.586l.814-.814a6.5 6.5 0 1 0-4-4z\"/><circle cx=\"16.5\" cy=\"7.5\" r=\".5\" fill=\"currentColor\"/>", "layers": "<path d=\"M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z\"/><path d=\"M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12\"/><path d=\"M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17\"/>", "ledger": "<path d=\"M2 6h4\"/><path d=\"M2 10h4\"/><path d=\"M2 14h4\"/><path d=\"M2 18h4\"/><rect width=\"16\" height=\"20\" x=\"4\" y=\"2\" rx=\"2\"/><path d=\"M15 2v20\"/><path d=\"M15 7h5\"/><path d=\"M15 12h5\"/><path d=\"M15 17h5\"/>", "link": "<path d=\"M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71\"/><path d=\"M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71\"/>", "list": "<path d=\"M13 5h8\"/><path d=\"M13 12h8\"/><path d=\"M13 19h8\"/><path d=\"m3 17 2 2 4-4\"/><path d=\"m3 7 2 2 4-4\"/>", "lock": "<rect width=\"18\" height=\"11\" x=\"3\" y=\"11\" rx=\"2\" ry=\"2\"/><path d=\"M7 11V7a5 5 0 0 1 10 0v4\"/>", "logout": "<path d=\"m16 17 5-5-5-5\"/><path d=\"M21 12H9\"/><path d=\"M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4\"/>", "mail": "<path d=\"m22 7-8.991 5.727a2 2 0 0 1-2.009 0L2 7\"/><rect x=\"2\" y=\"4\" width=\"20\" height=\"16\" rx=\"2\"/>", "map": "<path d=\"M14.106 5.553a2 2 0 0 0 1.788 0l3.659-1.83A1 1 0 0 1 21 4.619v12.764a1 1 0 0 1-.553.894l-4.553 2.277a2 2 0 0 1-1.788 0l-4.212-2.106a2 2 0 0 0-1.788 0l-3.659 1.83A1 1 0 0 1 3 19.381V6.618a1 1 0 0 1 .553-.894l4.553-2.277a2 2 0 0 1 1.788 0z\"/><path d=\"M15 5.764v15\"/><path d=\"M9 3.236v15\"/>", "mapPin": "<path d=\"M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0\"/><circle cx=\"12\" cy=\"10\" r=\"3\"/>", "menu": "<path d=\"M4 5h16\"/><path d=\"M4 12h16\"/><path d=\"M4 19h16\"/>", "mic": "<path d=\"M12 19v3\"/><path d=\"M19 10v2a7 7 0 0 1-14 0v-2\"/><rect x=\"9\" y=\"2\" width=\"6\" height=\"13\" rx=\"3\"/>", "monitor": "<rect width=\"20\" height=\"14\" x=\"2\" y=\"3\" rx=\"2\"/><line x1=\"8\" x2=\"16\" y1=\"21\" y2=\"21\"/><line x1=\"12\" x2=\"12\" y1=\"17\" y2=\"21\"/>", "moon": "<path d=\"M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401\"/>", "more": "<circle cx=\"12\" cy=\"12\" r=\"1\"/><circle cx=\"19\" cy=\"12\" r=\"1\"/><circle cx=\"5\" cy=\"12\" r=\"1\"/>", "move": "<path d=\"M12 2v20\"/><path d=\"m15 19-3 3-3-3\"/><path d=\"m19 9 3 3-3 3\"/><path d=\"M2 12h20\"/><path d=\"m5 9-3 3 3 3\"/><path d=\"m9 5 3-3 3 3\"/>", "palette": "<path d=\"M12 22a1 1 0 0 1 0-20 10 9 0 0 1 10 9 5 5 0 0 1-5 5h-2.25a1.75 1.75 0 0 0-1.4 2.8l.3.4a1.75 1.75 0 0 1-1.4 2.8z\"/><circle cx=\"13.5\" cy=\"6.5\" r=\".5\" fill=\"currentColor\"/><circle cx=\"17.5\" cy=\"10.5\" r=\".5\" fill=\"currentColor\"/><circle cx=\"6.5\" cy=\"12.5\" r=\".5\" fill=\"currentColor\"/><circle cx=\"8.5\" cy=\"7.5\" r=\".5\" fill=\"currentColor\"/>", "panelR": "<rect width=\"18\" height=\"18\" x=\"3\" y=\"3\" rx=\"2\"/><path d=\"M15 3v18\"/>", "pen": "<path d=\"M13 21h8\"/><path d=\"M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z\"/>", "phone": "<rect width=\"14\" height=\"20\" x=\"5\" y=\"2\" rx=\"2\" ry=\"2\"/><path d=\"M12 18h.01\"/>", "pilot": "<polygon points=\"3 11 22 2 13 21 11 13 3 11\"/>", "pin": "<path d=\"M12 17v5\"/><path d=\"M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z\"/>", "play": "<path d=\"M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z\"/>", "plug": "<path d=\"M12 22v-5\"/><path d=\"M15 8V2\"/><path d=\"M17 8a1 1 0 0 1 1 1v4a4 4 0 0 1-4 4h-4a4 4 0 0 1-4-4V9a1 1 0 0 1 1-1z\"/><path d=\"M9 8V2\"/>", "plus": "<path d=\"M5 12h14\"/><path d=\"M12 5v14\"/>", "pointer": "<path d=\"M14 4.1 12 6\"/><path d=\"m5.1 8-2.9-.8\"/><path d=\"m6 12-1.9 2\"/><path d=\"M7.2 2.2 8 5.1\"/><path d=\"M9.037 9.69a.498.498 0 0 1 .653-.653l11 4.5a.5.5 0 0 1-.074.949l-4.349 1.041a1 1 0 0 0-.74.739l-1.04 4.35a.5.5 0 0 1-.95.074z\"/>", "policy": "<path d=\"M13 22h5a2 2 0 0 0 2-2V8a2.4 2.4 0 0 0-.706-1.706l-3.588-3.588A2.4 2.4 0 0 0 14 2H6a2 2 0 0 0-2 2v3.3\"/><path d=\"M14 2v5a1 1 0 0 0 1 1h5\"/><path d=\"m7.69 16.479 1.29 4.88a.5.5 0 0 1-.698.591l-1.843-.849a1 1 0 0 0-.879.001l-1.846.85a.5.5 0 0 1-.692-.593l1.29-4.88\"/><circle cx=\"6\" cy=\"14\" r=\"3\"/>", "print": "<path d=\"M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2\"/><path d=\"M6 9V3a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v6\"/><rect x=\"6\" y=\"14\" width=\"12\" height=\"8\" rx=\"1\"/>", "puzzle": "<path d=\"M15.39 4.39a1 1 0 0 0 1.68-.474 2.5 2.5 0 1 1 3.014 3.015 1 1 0 0 0-.474 1.68l1.683 1.682a2.414 2.414 0 0 1 0 3.414L19.61 15.39a1 1 0 0 1-1.68-.474 2.5 2.5 0 1 0-3.014 3.015 1 1 0 0 1 .474 1.68l-1.683 1.682a2.414 2.414 0 0 1-3.414 0L8.61 19.61a1 1 0 0 0-1.68.474 2.5 2.5 0 1 1-3.014-3.015 1 1 0 0 0 .474-1.68l-1.683-1.682a2.414 2.414 0 0 1 0-3.414L4.39 8.61a1 1 0 0 1 1.68.474 2.5 2.5 0 1 0 3.014-3.015 1 1 0 0 1-.474-1.68l1.683-1.682a2.414 2.414 0 0 1 3.414 0z\"/>", "radar": "<path d=\"M19.07 4.93A10 10 0 0 0 6.99 3.34\"/><path d=\"M4 6h.01\"/><path d=\"M2.29 9.62A10 10 0 1 0 21.31 8.35\"/><path d=\"M16.24 7.76A6 6 0 1 0 8.23 16.67\"/><path d=\"M12 18h.01\"/><path d=\"M17.99 11.66A6 6 0 0 1 15.77 16.67\"/><circle cx=\"12\" cy=\"12\" r=\"2\"/><path d=\"m13.41 10.59 5.66-5.66\"/>", "realty": "<path d=\"M10 12h4\"/><path d=\"M10 8h4\"/><path d=\"M14 21v-3a2 2 0 0 0-4 0v3\"/><path d=\"M6 10H4a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-2\"/><path d=\"M6 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16\"/>", "receipt": "<path d=\"M12 17V7\"/><path d=\"M16 8h-6a2 2 0 0 0 0 4h4a2 2 0 0 1 0 4H8\"/><path d=\"M4 3a1 1 0 0 1 1-1 1.3 1.3 0 0 1 .7.2l.933.6a1.3 1.3 0 0 0 1.4 0l.934-.6a1.3 1.3 0 0 1 1.4 0l.933.6a1.3 1.3 0 0 0 1.4 0l.933-.6a1.3 1.3 0 0 1 1.4 0l.934.6a1.3 1.3 0 0 0 1.4 0l.933-.6A1.3 1.3 0 0 1 19 2a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1 1.3 1.3 0 0 1-.7-.2l-.933-.6a1.3 1.3 0 0 0-1.4 0l-.934.6a1.3 1.3 0 0 1-1.4 0l-.933-.6a1.3 1.3 0 0 0-1.4 0l-.933.6a1.3 1.3 0 0 1-1.4 0l-.934-.6a1.3 1.3 0 0 0-1.4 0l-.933.6a1.3 1.3 0 0 1-.7.2 1 1 0 0 1-1-1z\"/>", "refresh": "<path d=\"M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8\"/><path d=\"M21 3v5h-5\"/><path d=\"M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16\"/><path d=\"M8 16H3v5\"/>", "rocket": "<path d=\"M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5\"/><path d=\"M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09\"/><path d=\"M9 12a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.4 22.4 0 0 1-4 2z\"/><path d=\"M9 12H4s.55-3.03 2-4c1.62-1.08 5 .05 5 .05\"/>", "save": "<path d=\"M15.2 3a2 2 0 0 1 1.4.6l3.8 3.8a2 2 0 0 1 .6 1.4V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z\"/><path d=\"M17 21v-7a1 1 0 0 0-1-1H8a1 1 0 0 0-1 1v7\"/><path d=\"M7 3v4a1 1 0 0 0 1 1h7\"/>", "scale": "<path d=\"M12 3v18\"/><path d=\"m19 8 3 8a5 5 0 0 1-6 0zV7\"/><path d=\"M3 7h1a17 17 0 0 0 8-2 17 17 0 0 0 8 2h1\"/><path d=\"m5 8 3 8a5 5 0 0 1-6 0zV7\"/><path d=\"M7 21h10\"/>", "scan": "<path d=\"M3 7V5a2 2 0 0 1 2-2h2\"/><path d=\"M17 3h2a2 2 0 0 1 2 2v2\"/><path d=\"M21 17v2a2 2 0 0 1-2 2h-2\"/><path d=\"M7 21H5a2 2 0 0 1-2-2v-2\"/>", "search": "<path d=\"m21 21-4.34-4.34\"/><circle cx=\"11\" cy=\"11\" r=\"8\"/>", "send": "<path d=\"M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z\"/><path d=\"m21.854 2.147-10.94 10.939\"/>", "server": "<rect width=\"20\" height=\"8\" x=\"2\" y=\"2\" rx=\"2\" ry=\"2\"/><rect width=\"20\" height=\"8\" x=\"2\" y=\"14\" rx=\"2\" ry=\"2\"/><line x1=\"6\" x2=\"6.01\" y1=\"6\" y2=\"6\"/><line x1=\"6\" x2=\"6.01\" y1=\"18\" y2=\"18\"/>", "share": "<circle cx=\"18\" cy=\"5\" r=\"3\"/><circle cx=\"6\" cy=\"12\" r=\"3\"/><circle cx=\"18\" cy=\"19\" r=\"3\"/><line x1=\"8.59\" x2=\"15.42\" y1=\"13.51\" y2=\"17.49\"/><line x1=\"15.41\" x2=\"8.59\" y1=\"6.51\" y2=\"10.49\"/>", "shield": "<path d=\"M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z\"/><path d=\"m9 12 2 2 4-4\"/>", "slash": "<path d=\"M22 2 2 22\"/>", "sliders": "<path d=\"M10 5H3\"/><path d=\"M12 19H3\"/><path d=\"M14 3v4\"/><path d=\"M16 17v4\"/><path d=\"M21 12h-9\"/><path d=\"M21 19h-5\"/><path d=\"M21 5h-7\"/><path d=\"M8 10v4\"/><path d=\"M8 12H3\"/>", "sparkles": "<path d=\"M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z\"/><path d=\"M20 2v4\"/><path d=\"M22 4h-4\"/><circle cx=\"4\" cy=\"20\" r=\"2\"/>", "star": "<path d=\"M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z\"/>", "stockroom": "<path d=\"M18 21V10a1 1 0 0 0-1-1H7a1 1 0 0 0-1 1v11\"/><path d=\"M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 1.132-1.803l7.95-3.974a2 2 0 0 1 1.837 0l7.948 3.974A2 2 0 0 1 22 8z\"/><path d=\"M6 13h12\"/><path d=\"M6 17h12\"/>", "stop": "<rect width=\"18\" height=\"18\" x=\"3\" y=\"3\" rx=\"2\"/>", "swap": "<path d=\"M8 3 4 7l4 4\"/><path d=\"M4 7h16\"/><path d=\"m16 21 4-4-4-4\"/><path d=\"M20 17H4\"/>", "table": "<path d=\"M12 3v18\"/><rect width=\"18\" height=\"18\" x=\"3\" y=\"3\" rx=\"2\"/><path d=\"M3 9h18\"/><path d=\"M3 15h18\"/>", "tablet": "<rect width=\"16\" height=\"20\" x=\"4\" y=\"2\" rx=\"2\" ry=\"2\"/><line x1=\"12\" x2=\"12.01\" y1=\"18\" y2=\"18\"/>", "tag": "<path d=\"M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z\"/><circle cx=\"7.5\" cy=\"7.5\" r=\".5\" fill=\"currentColor\"/>", "target": "<circle cx=\"12\" cy=\"12\" r=\"10\"/><circle cx=\"12\" cy=\"12\" r=\"6\"/><circle cx=\"12\" cy=\"12\" r=\"2\"/>", "terminal": "<path d=\"m7 11 2-2-2-2\"/><path d=\"M11 13h4\"/><rect width=\"18\" height=\"18\" x=\"3\" y=\"3\" rx=\"2\" ry=\"2\"/>", "thermo": "<path d=\"M14 4v10.54a4 4 0 1 1-4 0V4a2 2 0 0 1 4 0Z\"/>", "trash": "<path d=\"M10 11v6\"/><path d=\"M14 11v6\"/><path d=\"M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6\"/><path d=\"M3 6h18\"/><path d=\"M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2\"/>", "trend": "<path d=\"M16 7h6v6\"/><path d=\"m22 7-8.5 8.5-5-5L2 17\"/>", "truck": "<path d=\"M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2\"/><path d=\"M15 18H9\"/><path d=\"M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14\"/><circle cx=\"17\" cy=\"18\" r=\"2\"/><circle cx=\"7\" cy=\"18\" r=\"2\"/>", "type": "<path d=\"M12 4v16\"/><path d=\"M4 7V5a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v2\"/><path d=\"M9 20h6\"/>", "undo": "<path d=\"M9 14 4 9l5-5\"/><path d=\"M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5a5.5 5.5 0 0 1-5.5 5.5H11\"/>", "user": "<path d=\"M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2\"/><circle cx=\"12\" cy=\"7\" r=\"4\"/>", "users": "<path d=\"M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2\"/><path d=\"M16 3.128a4 4 0 0 1 0 7.744\"/><path d=\"M22 21v-2a4 4 0 0 0-3-3.87\"/><circle cx=\"9\" cy=\"7\" r=\"4\"/>", "utensils": "<path d=\"M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2\"/><path d=\"M7 2v20\"/><path d=\"M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7\"/>", "video": "<path d=\"m16 13 5.223 3.482a.5.5 0 0 0 .777-.416V7.87a.5.5 0 0 0-.752-.432L16 10.5\"/><rect x=\"2\" y=\"6\" width=\"14\" height=\"12\" rx=\"2\"/>", "volume": "<path d=\"M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z\"/><path d=\"M16 9a5 5 0 0 1 0 6\"/><path d=\"M19.364 18.364a9 9 0 0 0 0-12.728\"/>", "volumeX": "<path d=\"M11 4.702a.7.7 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.7.7 0 0 0 11 19.298z\"/><path d=\"m16.5 14.5 5-5\"/><path d=\"m16.5 9.5 5 5\"/>", "wallet": "<path d=\"M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1\"/><path d=\"M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4\"/>", "wand": "<path d=\"m21.64 3.64-1.28-1.28a1.21 1.21 0 0 0-1.72 0L2.36 18.64a1.21 1.21 0 0 0 0 1.72l1.28 1.28a1.2 1.2 0 0 0 1.72 0L21.64 5.36a1.2 1.2 0 0 0 0-1.72\"/><path d=\"m14 7 3 3\"/><path d=\"M5 6v4\"/><path d=\"M19 14v4\"/><path d=\"M10 2v2\"/><path d=\"M7 8H3\"/><path d=\"M21 16h-4\"/><path d=\"M11 3H9\"/>", "wrench": "<path d=\"M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.106-3.105c.32-.322.863-.22.983.218a6 6 0 0 1-8.259 7.057l-7.91 7.91a1 1 0 0 1-2.999-3l7.91-7.91a6 6 0 0 1 7.057-8.259c.438.12.54.662.219.984z\"/>", "x": "<path d=\"M18 6 6 18\"/><path d=\"m6 6 12 12\"/>", "zap": "<path d=\"M15.914 4a1.5 1.5 0 00-2.474-1.561l-9 9A1.5 1.5 0 005.5 14h4.002a.5.5 0 01.471.666L8.086 20a1.5 1.5 0 002.475 1.56l9-9A1.5 1.5 0 0018.5 10h-3.997a.5.5 0 01-.472-.667z\"/>", "brand_crm": "<circle cx=\"12\" cy=\"12\" r=\"10\"/><circle cx=\"12\" cy=\"12\" r=\"6\"/><circle cx=\"12\" cy=\"12\" r=\"2\"/>", "brand_muhasebe": "<path d=\"M13 16H8\"/><path d=\"M14 8H8\"/><path d=\"M16 12H8\"/><path d=\"M4 3a1 1 0 0 1 1-1 1.3 1.3 0 0 1 .7.2l.933.6a1.3 1.3 0 0 0 1.4 0l.934-.6a1.3 1.3 0 0 1 1.4 0l.933.6a1.3 1.3 0 0 0 1.4 0l.933-.6a1.3 1.3 0 0 1 1.4 0l.934.6a1.3 1.3 0 0 0 1.4 0l.933-.6A1.3 1.3 0 0 1 19 2a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1 1.3 1.3 0 0 1-.7-.2l-.933-.6a1.3 1.3 0 0 0-1.4 0l-.934.6a1.3 1.3 0 0 1-1.4 0l-.933-.6a1.3 1.3 0 0 0-1.4 0l-.933.6a1.3 1.3 0 0 1-1.4 0l-.934-.6a1.3 1.3 0 0 0-1.4 0l-.933.6a1.3 1.3 0 0 1-.7.2 1 1 0 0 1-1-1z\"/>", "brand_stok": "<path d=\"M11 21.73a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73z\"/><path d=\"M12 22V12\"/><polyline points=\"3.29 7 12 12 20.71 7\"/><path d=\"m7.5 4.27 9 5.15\"/>", "brand_sigorta": "<path d=\"M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z\"/><path d=\"m9 12 2 2 4-4\"/>", "brand_klinik": "<path d=\"M2 9.5a5.5 5.5 0 0 1 9.591-3.676.56.56 0 0 0 .818 0A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.492 5.313a2 2 0 0 1-3 .019L5 15c-1.5-1.5-3-3.2-3-5.5\"/><path d=\"M3.22 13H9.5l.5-1 2 4.5 2-7 1.5 3.5h5.27\"/>", "brand_emlak": "<path d=\"M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8\"/><path d=\"M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z\"/>", "brand_sigortasite": "<path d=\"M12 13v7a2 2 0 0 0 4 0\"/><path d=\"M12 2v2\"/><path d=\"M20.992 13a1 1 0 0 0 .97-1.274 10.284 10.284 0 0 0-19.923 0A1 1 0 0 0 3 13z\"/>", "brand_restoran": "<path d=\"m16 2-2.3 2.3a3 3 0 0 0 0 4.2l1.8 1.8a3 3 0 0 0 4.2 0L22 8\"/><path d=\"M15 15 3.3 3.3a4.2 4.2 0 0 0 0 6l7.3 7.3c.7.7 2 .7 2.8 0L15 15Zm0 0 7 7\"/><path d=\"m2.1 21.8 6.4-6.3\"/><path d=\"m19 5-7 7\"/>", "car": "<path d=\"M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2\"/><circle cx=\"7\" cy=\"17\" r=\"2\"/><path d=\"M9 17h6\"/><circle cx=\"17\" cy=\"17\" r=\"2\"/>", "road-horizon": "<path d=\"M9 5h8.5a1 1 0 010 7h-11a1 1 0 000 7H15\"/><circle cx=\"18\" cy=\"19\" r=\"3\"/><circle cx=\"6\" cy=\"5\" r=\"3\"/>", "wall": "<rect width=\"18\" height=\"18\" x=\"3\" y=\"3\" rx=\"2\"/><path d=\"M12 9v6\"/><path d=\"M16 15v6\"/><path d=\"M16 3v6\"/><path d=\"M3 15h18\"/><path d=\"M3 9h18\"/><path d=\"M8 15v6\"/><path d=\"M8 3v6\"/>", "airplane": "<path d=\"M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z\"/>", "storefront": "<path d=\"M15 21v-5a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v5\"/><path d=\"M17.774 10.31a1.12 1.12 0 0 0-1.549 0 2.5 2.5 0 0 1-3.451 0 1.12 1.12 0 0 0-1.548 0 2.5 2.5 0 0 1-3.452 0 1.12 1.12 0 0 0-1.549 0 2.5 2.5 0 0 1-3.77-3.248l2.889-4.184A2 2 0 0 1 7 2h10a2 2 0 0 1 1.653.873l2.895 4.192a2.5 2.5 0 0 1-3.774 3.244\"/><path d=\"M4 10.95V19a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8.05\"/>", "coffee": "<path d=\"M10 2v2\"/><path d=\"M14 2v2\"/><path d=\"M16 8a1 1 0 0 1 1 1v8a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V9a1 1 0 0 1 1-1h14a4 4 0 1 1 0 8h-1\"/><path d=\"M6 2v2\"/>", "scissors": "<circle cx=\"6\" cy=\"6\" r=\"3\"/><path d=\"M8.12 8.12 12 12\"/><path d=\"M20 4 8.12 15.88\"/><circle cx=\"6\" cy=\"18\" r=\"3\"/><path d=\"M14.8 14.8 20 20\"/>", "books": "<path d=\"m16 6 4 14\"/><path d=\"M12 6v14\"/><path d=\"M8 8v12\"/><path d=\"M4 4v16\"/>", "paw-print": "<circle cx=\"11\" cy=\"4\" r=\"2\"/><circle cx=\"18\" cy=\"8\" r=\"2\"/><circle cx=\"20\" cy=\"16\" r=\"2\"/><path d=\"M9 10a5 5 0 0 1 5 5v3.5a3.5 3.5 0 0 1-6.84 1.045Q6.52 17.48 4.46 16.84A3.5 3.5 0 0 1 5.5 10Z\"/>", "music-notes": "<path d=\"M21 16V3a1 1 0 0 0-1.28-.96l-10 2.917a1 1 0 0 0-.72.96V19\"/><circle cx=\"18\" cy=\"16\" r=\"3\"/><circle cx=\"6\" cy=\"19\" r=\"3\"/>", "plant": "<path d=\"M14 9.536V7a4 4 0 0 1 4-4h1.5a.5.5 0 0 1 .5.5V5a4 4 0 0 1-4 4 4 4 0 0 0-4 4c0 2 1 3 1 5a5 5 0 0 1-1 3\"/><path d=\"M4 9a5 5 0 0 1 8 4 5 5 0 0 1-8-4\"/><path d=\"M5 21h14\"/>", "soccer-ball": "<path d=\"M10 14.66V17a1 1 0 0 1-1 1 2 2 0 0 0-2 2v2\"/><path d=\"M14 14.66V17a1 1 0 0 0 1 1 2 2 0 0 1 2 2v2\"/><path d=\"M17.916 10H19.5A2.5 2.5 0 0 0 22 7.5V5a1 1 0 0 0-1-1h-3\"/><path d=\"M4 22h16\"/><path d=\"M6 9a6 6 0 0 0 12 0V3a1 1 0 0 0-1-1H7a1 1 0 0 0-1 1z\"/><path d=\"M6.084 10H4.5A2.5 2.5 0 0 1 2 7.5V5a1 1 0 0 1 1-1h3\"/>", "confetti": "<path d=\"M5.8 11.3 2 22l10.7-3.79\"/><path d=\"M4 3h.01\"/><path d=\"M22 8h.01\"/><path d=\"M15 2h.01\"/><path d=\"M22 20h.01\"/><path d=\"m22 2-2.24.75a2.9 2.9 0 0 0-1.96 3.12c.1.86-.57 1.63-1.45 1.63h-.38c-.86 0-1.6.6-1.76 1.44L14 10\"/><path d=\"m22 13-.82-.33c-.86-.34-1.82.2-1.98 1.11c-.11.7-.72 1.22-1.43 1.22H17\"/><path d=\"m11 2 .33.82c.34.86-.2 1.82-1.11 1.98C9.52 4.9 9 5.52 9 6.23V7\"/><path d=\"M11 13c1.93 1.93 2.83 4.17 2 5-.83.83-3.07-.07-5-2-1.93-1.93-2.83-4.17-2-5 .83-.83 3.07.07 5 2Z\"/>", "barbell": "<path d=\"M17.596 12.768a2 2 0 1 0 2.829-2.829l-1.768-1.767a2 2 0 0 0 2.828-2.829l-2.828-2.828a2 2 0 0 0-2.829 2.828l-1.767-1.768a2 2 0 1 0-2.829 2.829z\"/><path d=\"m2.5 21.5 1.4-1.4\"/><path d=\"m20.1 3.9 1.4-1.4\"/><path d=\"M5.343 21.485a2 2 0 1 0 2.829-2.828l1.767 1.768a2 2 0 1 0 2.829-2.829l-6.364-6.364a2 2 0 1 0-2.829 2.829l1.768 1.767a2 2 0 0 0-2.828 2.829z\"/><path d=\"m9.6 14.4 4.8-4.8\"/>", "hospital": "<path d=\"M12 7v4\"/><path d=\"M14 21v-3a2 2 0 0 0-4 0v3\"/><path d=\"M14 9h-4\"/><path d=\"M18 11h2a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2h2\"/><path d=\"M18 21V5a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16\"/>", "paint-brush": "<path d=\"m14.622 17.897-10.68-2.913\"/><path d=\"M18.376 2.622a1 1 0 1 1 3.002 3.002L17.36 9.643a.5.5 0 0 0 0 .707l.944.944a2.41 2.41 0 0 1 0 3.408l-.944.944a.5.5 0 0 1-.707 0L8.354 7.348a.5.5 0 0 1 0-.707l.944-.944a2.41 2.41 0 0 1 3.408 0l.944.944a.5.5 0 0 0 .707 0z\"/><path d=\"M9 8c-1.804 2.71-3.97 3.46-6.583 3.948a.507.507 0 0 0-.302.819l7.32 8.883a1 1 0 0 0 1.185.204C12.735 20.405 16 16.792 16 15\"/>", "film-strip": "<rect width=\"18\" height=\"18\" x=\"3\" y=\"3\" rx=\"2\"/><path d=\"M7 3v18\"/><path d=\"M3 7.5h4\"/><path d=\"M3 12h18\"/><path d=\"M3 16.5h4\"/><path d=\"M17 3v18\"/><path d=\"M17 7.5h4\"/><path d=\"M17 16.5h4\"/>", "crane": "<rect x=\"2\" y=\"6\" width=\"20\" height=\"8\" rx=\"1\"/><path d=\"M17 14v7\"/><path d=\"M7 14v7\"/><path d=\"M17 3v3\"/><path d=\"M7 3v3\"/><path d=\"M10 14 2.3 6.3\"/><path d=\"m14 6 7.7 7.7\"/><path d=\"m8 6 8 8\"/>", "shopping-cart": "<path d=\"m2.05 2.05 1.099-.028a1 1 0 0 1 1.008.815l2.69 14.347A1 1 0 0 0 7.83 18H18\"/><path d=\"M4.563 5h16.435a1 1 0 0 1 .981 1.204l-1.026 6.226A2 2 0 0 1 18.962 14H6.25\"/><circle cx=\"18\" cy=\"20\" r=\"2\"/><circle cx=\"8\" cy=\"20\" r=\"2\"/>", "grains": "<path d=\"M2 22 16 8\"/><path d=\"M3.47 12.53 5 11l1.53 1.53a3.5 3.5 0 0 1 0 4.94L5 19l-1.53-1.53a3.5 3.5 0 0 1 0-4.94Z\"/><path d=\"M7.47 8.53 9 7l1.53 1.53a3.5 3.5 0 0 1 0 4.94L9 15l-1.53-1.53a3.5 3.5 0 0 1 0-4.94Z\"/><path d=\"M11.47 4.53 13 3l1.53 1.53a3.5 3.5 0 0 1 0 4.94L13 11l-1.53-1.53a3.5 3.5 0 0 1 0-4.94Z\"/><path d=\"M20 2h2v2a4 4 0 0 1-4 4h-2V6a4 4 0 0 1 4-4Z\"/><path d=\"M11.47 17.47 13 19l-1.53 1.53a3.5 3.5 0 0 1-4.94 0L5 19l1.53-1.53a3.5 3.5 0 0 1 4.94 0Z\"/><path d=\"M15.47 13.47 17 15l-1.53 1.53a3.5 3.5 0 0 1-4.94 0L9 15l1.53-1.53a3.5 3.5 0 0 1 4.94 0Z\"/><path d=\"M19.47 9.47 21 11l-1.53 1.53a3.5 3.5 0 0 1-4.94 0L13 11l1.53-1.53a3.5 3.5 0 0 1 4.94 0Z\"/>", "flower": "<path d=\"M12 5a3 3 0 1 1 3 3m-3-3a3 3 0 1 0-3 3m3-3v1M9 8a3 3 0 1 0 3 3M9 8h1m5 0a3 3 0 1 1-3 3m3-3h-1m-2 3v-1\"/><circle cx=\"12\" cy=\"8\" r=\"2\"/><path d=\"M12 10v12\"/><path d=\"M12 22c4.2 0 7-1.667 7-5-4.2 0-7 1.667-7 5Z\"/><path d=\"M12 22c-4.2 0-7-1.667-7-5 4.2 0 7 1.667 7 5Z\"/>", "hand-heart": "<path d=\"M11 14h2a2 2 0 0 0 0-4h-3c-.6 0-1.1.2-1.4.6L3 16\"/><path d=\"m14.45 13.39 5.05-4.694C20.196 8 21 6.85 21 5.75a2.75 2.75 0 0 0-4.797-1.837.276.276 0 0 1-.406 0A2.75 2.75 0 0 0 11 5.75c0 1.2.802 2.248 1.5 2.946L16 11.95\"/><path d=\"m2 15 6 6\"/><path d=\"m7 20 1.6-1.4c.3-.4.8-.6 1.4-.6h4c1.1 0 2.1-.4 2.8-1.2l4.6-4.4a1 1 0 0 0-2.75-2.91\"/>", "sailboat": "<path d=\"M10 2v15\"/><path d=\"M7 22a4 4 0 0 1-4-4 1 1 0 0 1 1-1h16a1 1 0 0 1 1 1 4 4 0 0 1-4 4z\"/><path d=\"M9.159 2.46a1 1 0 0 1 1.521-.193l9.977 8.98A1 1 0 0 1 20 13H4a1 1 0 0 1-.824-1.567z\"/>", "branch": "<path d=\"M15 6a9 9 0 0 0-9 9V3\"/><circle cx=\"18\" cy=\"6\" r=\"3\"/><circle cx=\"6\" cy=\"18\" r=\"3\"/>", "package": "<path d=\"M11 21.73a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73z\"/><path d=\"M12 22V12\"/><polyline points=\"3.29 7 12 12 20.71 7\"/><path d=\"m7.5 4.27 9 5.15\"/>", "circleX": "<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"m15 9-6 6\"/><path d=\"m9 9 6 6\"/>", "coins": "<path d=\"M13.744 17.736a6 6 0 1 1-7.48-7.48\"/><path d=\"M15 6h1v4\"/><path d=\"m6.134 14.768.866-.5 2 3.464\"/><circle cx=\"16\" cy=\"8\" r=\"6\"/>", "plusCircle": "<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"M8 12h8\"/><path d=\"M12 8v8\"/>", "paperclip": "<path d=\"m16 6-8.414 8.586a2 2 0 0 0 2.829 2.829l8.414-8.586a4 4 0 1 0-5.657-5.657l-8.379 8.551a6 6 0 1 0 8.485 8.485l8.379-8.551\"/>", "search2": "<path d=\"m21 21-4.34-4.34\"/><circle cx=\"11\" cy=\"11\" r=\"8\"/>", "layout": "<rect width=\"7\" height=\"9\" x=\"3\" y=\"3\" rx=\"1\"/><rect width=\"7\" height=\"5\" x=\"14\" y=\"3\" rx=\"1\"/><rect width=\"7\" height=\"9\" x=\"14\" y=\"12\" rx=\"1\"/><rect width=\"7\" height=\"5\" x=\"3\" y=\"16\" rx=\"1\"/>", "appWindow": "<rect x=\"2\" y=\"4\" width=\"20\" height=\"16\" rx=\"2\"/><path d=\"M10 4v4\"/><path d=\"M2 8h20\"/><path d=\"M6 4v4\"/>", "chevUp": "<path d=\"m18 15-6-6-6 6\"/>", "info": "<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"M12 16v-4\"/><path d=\"M12 8h.01\"/>", "lightbulb": "<path d=\"M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5\"/><path d=\"M9 18h6\"/><path d=\"M10 22h4\"/>", "bookOpen": "<path d=\"M12 5v16\"/><path d=\"M20.001 19A2 2 0 0022 17V5a2 2 0 00-1.999-2L16 3.002A5 5 0 0012 5a5 5 0 00-4-2H4a2 2 0 00-2 2v12a2 2 0 001.999 2H8a5 5 0 014 2 5 5 0 014-2z\"/>", "penTool": "<path d=\"m18 13-.654-4.736a4 4 0 00-2.756-3.266l-9.163-2.9a2 2 0 00-2.017.493l-.82.819a2 2 0 00-.492 2.017l2.9 9.163a4 4 0 003.266 2.756L13 18\"/><path d=\"M18.648 12.352a1.205 1.205 0 011.704 0l1.296 1.296a1.205 1.205 0 010 1.704l-6.296 6.296a1.205 1.205 0 01-1.704 0l-1.296-1.296a1.205 1.205 0 010-1.704z\"/><path d=\"m3 3 6.586 6.586\"/><circle cx=\"11\" cy=\"11\" r=\"2\"/>", "shapes": "<path d=\"M8.3 10a.7.7 0 0 1-.626-1.079L11.4 3a.7.7 0 0 1 1.198-.043L16.3 8.9a.7.7 0 0 1-.572 1.1Z\"/><rect x=\"3\" y=\"14\" width=\"7\" height=\"7\" rx=\"1\"/><circle cx=\"17.5\" cy=\"17.5\" r=\"3.5\"/>", "store": "<path d=\"M15 21v-5a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v5\"/><path d=\"M17.774 10.31a1.12 1.12 0 0 0-1.549 0 2.5 2.5 0 0 1-3.451 0 1.12 1.12 0 0 0-1.548 0 2.5 2.5 0 0 1-3.452 0 1.12 1.12 0 0 0-1.549 0 2.5 2.5 0 0 1-3.77-3.248l2.889-4.184A2 2 0 0 1 7 2h10a2 2 0 0 1 1.653.873l2.895 4.192a2.5 2.5 0 0 1-3.774 3.244\"/><path d=\"M4 10.95V19a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8.05\"/>", "bellDot": "<path d=\"M10.268 21a2 2 0 0 0 3.464 0\"/><path d=\"M11.68 2.009A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673c-.824-.85-1.678-1.731-2.21-3.348\"/><circle cx=\"18\" cy=\"5\" r=\"3\"/>", "sun": "<circle cx=\"12\" cy=\"12\" r=\"4\"/><path d=\"M12 2v2\"/><path d=\"M12 20v2\"/><path d=\"m4.93 4.93 1.41 1.41\"/><path d=\"m17.66 17.66 1.41 1.41\"/><path d=\"M2 12h2\"/><path d=\"M20 12h2\"/><path d=\"m6.34 17.66-1.41 1.41\"/><path d=\"m19.07 4.93-1.41 1.41\"/>", "userRound": "<path d=\"M17.925 20.056a6 6 0 0 0-11.851.001\"/><circle cx=\"12\" cy=\"11\" r=\"4\"/><circle cx=\"12\" cy=\"12\" r=\"10\"/>", "checkCircle": "<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"m16 9-5.5 5.5L8 12\"/>", "arrowLeft": "<path d=\"m12 19-7-7 7-7\"/><path d=\"M19 12H5\"/>", "github": "<path d=\"M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4\"/><path d=\"M9 18c-4.51 2-5-2-7-2\"/>"};
/* END shared icons */
// Distinct silhouettes for the five persistent workspace destinations.
Object.assign(ICON_SVG,{
 studioPreview:'<rect x="2" y="4" width="20" height="14" rx="3"/><path d="m10 8 5 3-5 3z" fill="currentColor" stroke="none"/><path d="M9 21h6m-3-3v3"/>',
 studioDesign:'<path d="m4 20 2-8 9-9 6 6-9 9-8 2Z"/><path d="m12 6 6 6M6 12l6 6m-5-1 5-5"/>',
 studioImage:'<rect x="2.5" y="3.5" width="19" height="17" rx="3"/><circle cx="8" cy="9" r="1.6" fill="currentColor" stroke="none"/><path d="m3 17 4-4 3 3 5-7 6 7"/>',
 studioCode:'<path d="m7 7-5 5 5 5m10-10 5 5-5 5M14 4l-4 16"/>',
 studioDiff:'<circle cx="6" cy="5" r="2"/><circle cx="6" cy="19" r="2"/><circle cx="18" cy="6" r="2"/><path d="M6 7v10m0-3c7 0 12 0 12-6"/>',
 studioMenu:'<rect x="2.5" y="4" width="19" height="16" rx="3"/><path d="M9 4v16M5.5 8h.5m-.5 4h.5"/>',
 studioChat:'<path d="M4 17c-1-1-2-3-2-6 0-5 4-8 10-8s10 3 10 8-4 9-10 9c-2 0-4 0-5-1l-4 2z"/><path d="M7 9h10M7 13h6"/>',
 studioSplit:'<rect x="2" y="4" width="20" height="16" rx="3"/><path d="M10 4v16"/><path d="M5 8h2m-2 4h2"/>',
 studioBack:'<path d="m10 5-7 7 7 7M4 12h12a4 4 0 0 0 4-4V5"/>',
 studioEditDesign:'<rect x="3" y="3" width="13" height="13" rx="2.5"/><path d="M7 8h5M7 12h3"/><path d="M13.5 20.5 21 13a1.6 1.6 0 0 0-2.3-2.3L11 18.2l-.7 3z"/>',
 studioOpenWeb:'<rect x="2.5" y="4" width="19" height="16" rx="3"/><path d="M2.5 9h19"/><circle cx="12" cy="14.5" r="3.5"/><path d="M8.5 14.5h7M12 11a5.5 5.5 0 0 0 0 7"/>',
 studioPlanDeploy:'<path d="M13 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h6"/><path d="M8 8h4M8 12h3"/><path d="M17 20V9m0 0-3 3m3-3 3 3"/>',
 dna:'<path d="m10 16 1.5 1.5"/><path d="m14 8-1.5-1.5"/><path d="M15 2c-1.798 1.998-2.518 3.995-2.807 5.993"/><path d="m16.5 10.5 1 1"/><path d="m17 6-2.891-2.891"/><path d="M2 15c6.667-6 13.333 0 20-6"/><path d="m20 9 .891.891"/><path d="M3.109 14.109 4 15"/><path d="m6.5 12.5 1 1"/><path d="m7 18 2.891 2.891"/><path d="M9 22c1.798-1.998 2.518-3.995 2.807-5.993"/>'
});
ICON_SVG.agentOutline='<path d="M7 9C4 5 3 7 4 10c.4 1.4 1.3 2.3 3 2.7M17 9c3-4 4-2 3 1-.4 1.4-1.3 2.3-3 2.7M9 6 7 3m8 3 2-3"/><path d="M17 12a5 5 0 0 0-10 0v2a5 5 0 0 0 10 0zM7.5 14h9M9 17h6M12 19v2"/>';
const Icon=({n,s=18,c,w,style})=>n==="gitmappAgent"?html`<img class="gm-agent-icon" aria-hidden="true" alt="" src="brand/app-icon.svg?v=corp3" width=${s} height=${s} style=${style}/>`:html`<svg class="gm-icon" aria-hidden="true" focusable="false" width=${s} height=${s} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width=${w||(s<=14?2:s>=28?1.5:1.75)} stroke-linecap="round" stroke-linejoin="round" style=${{color:c,flexShrink:0,display:"inline-block",verticalAlign:"middle",...style}} dangerouslySetInnerHTML=${{__html:ICON_SVG[n]||ICON_SVG.apps}}></svg>`;
const ImageWorkspace=window.GM_IMAGE_WORKSPACE({React,Icon});
ICON_SVG.drive='<path d="M8.5 3.5h7L22 15l-3.5 6h-13L2 15zM8.5 3.5 15 15h7M5.5 21l6.5-11.5"/>';
ICON_SVG.graduation='<path d="M2 10 12 5l10 5-10 5-10-5Zm4 2v5c3 3 9 3 12 0v-5m4-2v7"/>';
ICON_SVG.arrowDown='<path d="M12 5v14m0 0 6-6m-6 6-6-6"/>';
ICON_SVG.archive='<rect width="20" height="5" x="2" y="3" rx="1"/><path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8"/><path d="M10 12h4"/>';
ICON_SVG.messageSquare='<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>';
// Connector dependencies are defined by the tools and catalog scripts.
let connectorComponent;
function ConnectorsPage(props){
 connectorComponent ??= window.GM_CONNECTOR_HOST({React,html,Icon,UiDialog,DriveImport,api,LS,API,GhTokenForm,AppIntegrationsPage,GoogleWorkspacePanel:window.__gmGoogleWorkspacePanel});
 return React.createElement(connectorComponent,props);
}
const {WorkspaceToolbox,StudioResizer}=window.GM_WORKSPACE_TOOLBOX({React,ReactDOM,html,Icon,LS,track});
const {WorkspaceModePicker,ProjectBrief,toolsByMode,relevantConnectors}=window.GM_WORKSPACE_NAVIGATION({React,html,Icon});
// Yavaş dönen, nefes alan yıldız (çalışma göstergesi)
const Spark=({s=18,on=true})=>html`<svg width=${s} height=${s} viewBox="0 0 24 24" className=${on?"spark on":"spark"} style=${{flexShrink:0}}><defs><linearGradient id="spg" gradientUnits="userSpaceOnUse" x1="3" y1="3" x2="21" y2="21"><stop offset="0" stop-color="#f4ffb3"/><stop offset="1" stop-color="#e4ff3d"/></linearGradient></defs><g stroke="url(#spg)" stroke-width="2.4" stroke-linecap="round">${[0,45,90,135].map(a=>html`<line key=${a} x1="12" y1="3" x2="12" y2="21" transform=${"rotate("+a+" 12 12)"}/>`)}</g></svg>`;

// Codex tarzı yazı efekti
function Typewriter({text,speed=12,onDone}){
 const [n,setN]=useState(0);
 useEffect(()=>{setN(0);if(!text)return;let i=0;const step=Math.max(1,Math.round(text.length/180));const t=setInterval(()=>{i+=step;setN(i);if(i>=text.length){clearInterval(t);onDone&&onDone()}},speed);return()=>clearInterval(t)},[text]);
 return html`<span>${text.slice(0,n)}${n<text.length?html`<span class="caret"></span>`:""}</span>`;
}

// Akışlı API çağrısı (sunucu olayları)
const netErr=e=>{if(e&&e.name==="AbortError")return e;if(e instanceof TypeError||/load failed|failed to fetch|networkerror|network connection was lost/i.test(String(e&&e.message))){const x=new Error("Bağlantı kesildi. İş sunucuda sürüyor olabilir; yeniden başlatmadan önce durumunu kontrol et.");x.status=0;x.net=true;return x}return e};
async function apiStream(path,body,onDelta,signal,onPhase){try{return await apiStream0(path,body,onDelta,signal,onPhase)}catch(e){throw netErr(e)}}
async function apiStream0(path,body,onDelta,signal,onPhase){
 const t=TOK.get();const r=await fetch(API+path,body===null?{method:"GET",signal,headers:t?{Authorization:"Bearer "+t}:{}}:{method:"POST",signal,headers:{"Content-Type":"application/json",...(t?{Authorization:"Bearer "+t}:{})},body:JSON.stringify({...body,stream:true})});
 if(!r.ok){let j={};try{j=await r.json()}catch(e){}const e=new Error(j.error||("Sunucu hatası ("+r.status+")"));e.status=r.status;e.execution=j.execution;throw e}
 const rd=r.body.getReader();const dec=new TextDecoder();let buf="",final=null;
 while(true){const {done,value}=await rd.read();if(done)break;buf+=dec.decode(value,{stream:true});let i;
  while((i=buf.indexOf("\n\n"))>=0){const chunk=buf.slice(0,i);buf=buf.slice(i+2);const line=chunk.split("\n").find(l=>l.startsWith("data:"));if(!line)continue;let ev;try{ev=JSON.parse(line.slice(5))}catch(e){continue}
   if(ev.t==="delta")onDelta(ev.d);else if(ev.t==="job")onPhase?.("job:"+ev.id);else if(ev.t==="phase")onPhase?.(ev.phase,ev.data);else if(ev.t==="activity")onPhase?.("activity",ev.event);else if(ev.t==="execution")onPhase?.("execution",ev.data);else if(ev.t==="done")final=ev;else if(ev.t==="error"){const e=new Error(ev.error);e.status=ev.status;e.execution=ev.execution;throw e}}}
 if(!final){const e=new Error("Yanıt bağlantısı kesildi. İşin durumunu kontrol et.");e.status=0;e.net=true;throw e}crEvent(final);return final;
}
// Yalnız ilk çağrı işi başlatır; kopan akış aynı iş kimliğinden, sınırlı sayıda yeniden okunur.
async function apiJobStream(path,body,onDelta,signal,onPhase){
 let jid=body?.jobId||(/^\/api\/ai\/jobs\/([^/]+)\/stream$/.exec(path)||[])[1];
 const phase=(name,data)=>{if(String(name).startsWith("job:"))jid=name.slice(4);onPhase?.(name,data)};
 for(let attempt=0;;attempt++){
  try{return await apiStream(attempt?"/api/ai/jobs/"+jid+"/stream":path,attempt?null:body,onDelta,signal,phase)}
  catch(error){if(!jid||!error.net||attempt>=3||signal?.aborted)throw error;
   phase("reconnecting");
   await new Promise((resolve,reject)=>{const abort=()=>{clearTimeout(timer);reject(new DOMException("İşlem durduruldu","AbortError"))};const timer=setTimeout(()=>{signal?.removeEventListener("abort",abort);resolve()},Math.min(4000,1000*2**attempt));if(signal?.aborted)abort();else signal?.addEventListener("abort",abort,{once:true})});
  }
 }
}
function useFlowSources(scope,toast){
 const key="flowSources:"+scope;
 const read=()=>cleanSources(LS.get(key,[]),30);
 const [version,refresh]=useState(0);
 const saved=useMemo(read,[key,version]);
 useEffect(()=>{
  function sync(event){if(event.detail===key||event.key===key)refresh(v=>v+1)}
  addEventListener("gm:flow-sources",sync);addEventListener("storage",sync);
  return()=>{removeEventListener("gm:flow-sources",sync);removeEventListener("storage",sync)};
 },[key]);
 function write(sources,message){
  if(!LS.set(key,sources)){toast("Kaynak kaydedilemedi. Cihaz depolamasını kontrol et.");return}
  dispatchEvent(new CustomEvent("gm:flow-sources",{detail:key}));toast(message);
 }
 function saveSource(source){
  const previous=read();
  if(previous.some(item=>item.url===source.url))return;
  if(previous.length>=30){toast("Proje alanında yer açmak için bir kaynağı kaldır.");return}
  write(cleanSources([source,...previous],30),"Kaynak kaydedildi");
  track("preview_tool",{query:"research-source-save"});
 }
 return {saved,saveSource,removeSource:source=>write(read().filter(item=>item.url!==source.url),"Kaynak kaldırıldı")};
}
async function queryWeb(query,signal){
 track("preview_tool",{query:"web-research"});
 const intent=window.GitmappStudioWeb?.detectIntent(query);
 const type=intent?.kind==="images"||!intent&&window.GitmappStudioWeb?.isImageSearchQuery(query)?"images":"web";
 const result=await api("POST","/api/research/web",{query:intent?.kind==="images"&&intent.url?intent.url:query,type},signal);
 return window.GitmappStudioWeb?.normalizeResearch({...result,query,kind:type==="images"?"images":"search"})||{query,provider:String(result.provider||"").slice(0,60),sources:cleanSources(result.sources)};
}
async function shareFlowFile(file,toast){
 try{
  if(navigator.canShare?.({files:[file]})){await navigator.share({files:[file]});return}
  const url=URL.createObjectURL(file),link=document.createElement("a");
  link.href=url;link.download=file.name;link.click();setTimeout(()=>URL.revokeObjectURL(url),4000);
  toast("Paylaşmak için dosya indirildi");
 }catch(error){if(error.name!=="AbortError")toast("Dosya paylaşılamadı. Yeniden dene.")}
}
async function shareFlowImage(item,toast){
 const title=item.name||"Gitmapp görseli";
 const link=webLink(item.url);
 if(link){
  try{if(navigator.share){await navigator.share({url:link,title});return}}
  catch(error){if(error.name==="AbortError")return}
  return copyText(link,toast,"Görsel bağlantısı kopyalandı");
 }
 const data=imageLink(item.url);
 if(!data)return;
 const [header,encoded]=data.split(",");
 const type=header.slice(5,-7);
 const bytes=Uint8Array.from(atob(encoded),char=>char.charCodeAt(0));
 return shareFlowFile(new File([bytes],title+"."+type.split("/")[1].replace("jpeg","jpg"),{type}),toast);
}
function clTopic(t,kind){t=String(t||"").replace(/\s+/g," ").trim();if(kind==="review")return "Kod kontrolü değerlendiriliyor";t=t.replace(/^Yapılacaklar listesindeki /,"");const sh=t.length>46?t.slice(0,44).replace(/\s\S*$/,"")+"…":t;return sh?"“"+sh+"” isteği değerlendiriliyor":"İstek değerlendiriliyor"}
const clTime=s=>s>=60?Math.floor(s/60)+" dk "+(s%60)+" sn":s+" sn";
function ClSpark({s=18}){return html`<span class="clspark" style=${{width:s,height:s}} aria-hidden="true"><svg viewBox="0 0 24 24" width=${s} height=${s}>${[0,45,90,135,180,225,270,315].map((a,i)=>html`<rect key=${a} class=${"r"+(i%4)} x="10.9" y="1.5" width="2.2" height="9" rx="1.1" transform=${"rotate("+a+" 12 12)"}/>`)}</svg></span>`}

const STUDIO_ACTIVITY={
 research:{waiting:"Web kaynakları aranıyor",done:"Kaynak araması tamamlandı"},
 build:{waiting:"Uygulama üretiliyor",done:"Önizleme hazır",sending:"Üretim isteği gönderildi"},
 update:{waiting:"İstek gönderiliyor",done:"Önizleme güncellendi",sending:"Mevcut index.html ile değişiklik isteği gönderildi"},
 review:{waiting:"Kod kontrolü sürüyor",done:"Kod kontrolü tamamlandı",sending:"Mevcut index.html kontrol için gönderildi"},
 plan:{waiting:"Yapım planı hazırlanıyor",done:"Yapım planı hazır",sending:"Planlama isteği gönderildi"},
 agent:{waiting:"Yapılacaklar listesi hazırlanıyor",done:"Yapılacaklar listesi hazır",sending:"Adım listesi isteği gönderildi"},
 chat:{waiting:"Yanıt hazırlanıyor",done:"Yanıt hazır",sending:"Soru gönderildi"}
};
function upsertActivity(events,event){
 const list=Array.isArray(events)?events:[];
 if(!event||typeof event.id!=="string"||!event.id||event.id.length>512||typeof event.runId!=="string"||!event.runId||event.runId.length>120||!Number.isSafeInteger(event.seq)||event.seq<0||!["commentary","tool"].includes(event.kind)||!["running","completed","failed","cancelled","waiting"].includes(event.status)||typeof event.text!=="string"||!event.text.trim())return list;
 if(list.length&&list[0].runId!==event.runId)return list;
 const at=list.findIndex(item=>item.id===event.id&&item.runId===event.runId);
 if(at>=0&&list[at].seq>=event.seq)return list;
 const href=typeof event.href==="string"&&/^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/pull\/\d+$/.test(event.href)?event.href:undefined;
 const item={id:event.id,runId:event.runId,seq:event.seq,kind:event.kind,status:event.status,text:event.text.slice(0,1200),detail:typeof event.detail==="string"?event.detail.slice(0,350):undefined,tool:typeof event.tool==="string"?event.tool.slice(0,80):undefined,href,at:event.at};
 if(at<0)return [...list,item].slice(-40);
 return list.map((value,index)=>index===at?item:value);
}
function conversationShouldFollow(element){return !!element&&element.scrollHeight-element.clientHeight-element.scrollTop<44}
function activityVerification(value){
 if(!value||!["passed","failed","not_run"].includes(value.status))return null;
 return {status:value.status,note:typeof value.note==="string"?value.note.slice(0,1200):"",checks:(Array.isArray(value.checks)?value.checks:[]).filter(check=>check&&typeof check.label==="string"&&["passed","failed","not_run"].includes(check.status)).slice(0,20).map(check=>({id:String(check.id||check.label).slice(0,100),label:check.label.slice(0,200),status:check.status,detail:typeof check.detail==="string"?check.detail.slice(0,1200):""}))};
}
const studioFailed=log=>!!(log.error||log.cut||log.stopped||log.rejected||log.pending);
function studioStatus(log){
 if(log.pending)return "İşin durumu bekleniyor";
 if(log.stopped)return "İşlem durduruldu";
 if(log.cut)return "İşlem yarıda kaldı";
 if(log.asked)return "Yanıtın için bekliyor";
 if(log.rejected)return "Önizleme uygulanmadı";
 if(log.error)return "İşlem tamamlanamadı";
 if(log.events?.includes("unchanged"))return "Değişiklik oluşmadı";
 if(log.events?.includes("plan-question"))return "Plan için yanıtın bekleniyor";
 if(log.events?.includes("plan-reply"))return "Plan hakkında yanıt hazır";
 if(log.outcome==="needs_attention")return "Önizleme hazır · kontrol gerekiyor";
 if(log.outcome==="ready_for_review")return "Önizleme incelemeye hazır";
 return STUDIO_ACTIVITY[log.kind]?.done||"İşlem tamamlandı";
}
// v5.14 — Claude Code tarzı işlem kartı: her adım açılır, içinde "İstek" ve "Yanıt" blokları
const PAGE_T0=Date.now();
const CC_MODES=[["oto","sparkles","Otomatik","Kararı Gitmapp verir: büyük işte önce plan, küçük işte doğrudan"],["hizli","zap","Hızlı","Değişiklikleri doğrudan uygular"],["planli","compass","Planlama","Önce plan çıkarır, onaylayınca yazar"],["ajan","gitmappAgent","Ajan","İşi adımlara böler, listeyi onaylayınca sırayla uygular"]];
const CX_KIND={app:"Uygulama",site:"Web sitesi",game:"Oyun"},MODE_TR={hizli:"Hızlı",planli:"Planlı",ajan:"Ajan"};
function ClIO({label,children,mono=true}){return html`<div class="cx-io"><small>${label}</small><div class=${mono?"cx-pre":"cx-txt"}>${children}</div></div>`}
function ActivityIcon({name="monitor",size=17}){
 return html`<span class="activity-icon" aria-hidden="true"><${Icon} n=${name} s=${size}/></span>`;
}
function ClStepRow({title,state,children,open0=false,activityIcon}){const [o,setO]=useState(open0);const has=!!children;
 return html`<div class=${"cx-step "+(state||"")}><button type="button" class="cx-row" disabled=${!has} aria-expanded=${has?o:undefined} onClick=${()=>has&&setO(!o)}><span class="cx-ic">${state==="run"?html`<${ActivityIcon} name=${activityIcon} size=${13}/>`:state==="err"||state==="warn"?html`<${Icon} n="alert" s=${13}/>`:html`<${Icon} n="check" s=${13} w=${2.4}/>`}</span><span class=${state==="run"?"shimmer":""}>${title}</span>${has&&html`<${Icon} n=${o?"chevDown":"chevRight"} s=${14}/>`}</button>${o&&has&&html`<div class="cx-body">${children}</div>`}</div>`}
// v5.63 — Claude Code tarzı akış: kısa anlatım cümlesi + gri, açılır işlem satırı ("Çalıştırdı bir komut ›").
// Çalışan satırda turuncu-sarı nokta göstergesi ve süre ("4d 17sn"); bitince adımlar "Çalıştırıldı N adım ›" altında toplanır.
const ccTime=s=>{s=Math.max(0,Math.floor(s||0));return s>=60?Math.floor(s/60)+"d "+(s%60)+"sn":s+"sn"};
function CcDots(){return html`<span class="cc-dots" aria-hidden="true"><i></i><i></i><i></i><i></i></span>`}
// v5.73 — tek satırlık işlem: [ikon] Fiil · ayrıntı   süre ›  (çalışırken ikon halkası döner, yazı parlar)
function CcRow({label,detail,icon,run,err,time,children,open0=false}){
 const [o,setO]=useState(open0);const has=!!children;
 return html`<div class=${"cc-row"+(run?" run":"")+(err?" err":"")}>
  <button type="button" class="cc-rbtn" aria-expanded=${has?o:undefined} disabled=${!has} onClick=${()=>setO(!o)}>
   <span class=${"cc-ico"+(run?" run":"")}><${Icon} n=${err?"alert":icon||"dot"} s=${13}/></span>
   <span class=${run?"shimmer":""} role=${run?"status":undefined}>${label}</span>${detail&&html`<span class="cc-det">${detail}</span>`}${Number.isFinite(time)&&html`<time>${ccTime(time)}</time>`}${has&&html`<${Icon} n=${o?"chevDown":"chevRight"} s=${15}/>`}
  </button>${o&&has&&html`<div class="cc-body">${children}</div>`}</div>`}
function showActivity(event){
 if(["failed","waiting","cancelled"].includes(event.status))return true;
 const key=String(event.id||"").split(":").at(-1);
 if(/^model-\d+$/.test(key))return false;
 if(event.tool==="repository")return true;
 if(key==="tool-selection"&&event.status==="completed")return false;
 if(key==="generation")return event.status==="running";
 return !["context","model-connection","outcome"].includes(key);
}
const activityIcon=tool=>({model:"cpu",generation:"code",repository:"gitmappAgent",list:"folder",read:"file",grep:"search",edit:"edit",write:"file",run_script:"code",run_workflow:"play",checks:"shield",code:"code",check:"shield",validation:"shield",save:"branch",git:"branch",github:"github",connector:"plug",design:"palette",search:"search"}[tool]||"plug");
function currentActivity(events=[]){
 return (Array.isArray(events)?events:[]).reduce((last,event)=>event.status==="running"&&showActivity(event)&&(!last||event.seq>last.seq)?event:last,null);
}
function ConversationActivity({events=[],running=false,pending=false,stopped=false,omit}){
 const items=(Array.isArray(events)?events:[]).filter(event=>event!==omit&&showActivity(event));
 if(!items.length)return null;
 return html`<${AntigravityFlowFeed} events=${items} running=${running} pending=${pending} stopped=${stopped}/>`;
}
function ConversationWorkStatus({label,icon="dot",running=true}){
 return html`<div class="conversation-work-status" role="status" data-work-state=${running?"running":undefined}>${running?html`<${ActivityIcon} name=${icon} size=${14}/>`:html`<${Icon} n=${icon} s=${14}/>`}<span>${label}</span></div>`;
}
function ConversationVerification({verification}){
 const value=activityVerification(verification);if(!value)return null;
 const label=value.status==="failed"?"Kontrolde sorun bulundu":value.status==="passed"?"Yapılan kontroller":"Kontrol kapsamı";
 return html`<details class="conversation-verification"><summary><${Icon} n=${value.status==="failed"?"alert":"shield"} s=${14}/>${label}</summary>${value.note&&html`<p>${value.note}</p>`}${value.checks.length>0&&html`<ul>${value.checks.map(check=>html`<li key=${check.id}>${check.label}: ${check.status==="passed"?"geçti":check.status==="failed"?"sorun var":"doğrulanmadı"}${check.detail&&html`<p>${check.detail}</p>`}</li>`)}</ul>`}</details>`;
}
const studioDuration=ms=>Number.isFinite(ms)?(ms<10000?(ms/1000).toLocaleString("tr-TR",{maximumFractionDigits:1})+" sn":clTime(Math.round(ms/1000))):"—";
const studioCount=n=>Number.isFinite(n)?n.toLocaleString("tr-TR"):"—";
const executionMode={chat:"Sohbet",patch:"Değişen parçalar",html:"Tam HTML",review:"Kod inceleme",plan:"Yapım planı",tasks:"Yapılacaklar listesi"};
function studioAttemptStatus(status){
 if(status>=200&&status<300)return "Bağlandı · "+status;
 const reason={402:"Sağlayıcı bakiyesi yetersiz",404:"Model bulunamadı",429:"İstek sınırına ulaşıldı"}[status];
 return status?(reason||"İstek başarısız")+" · "+status:"Bağlantı hatası";
}
