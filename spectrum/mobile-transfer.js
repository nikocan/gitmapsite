/* Gitmapp · QR telefon önizlemesi ve asistan bağlama (200 prosedürel kart kaldırıldı) */
(function (w) {
"use strict";
const DEFAULT_SPEC={cat:'Proje',features:'Kayıtlar',item:'Başlık',field:'Not',v:0};
function moduleFor(s,app){
 const spec=s||DEFAULT_SPEC;
 return {title:app.title,description:spec.cat+' · '+spec.features,kind:'custom',customStyle:{mobileLabApp:app.id},viewMode:['cards','board','table'][(spec.v||0)%3],
 fields:[{label:spec.item,key:'entry',type:'text'},{label:spec.field,key:'detail',type:/Adet|Tutar/.test(spec.field)?'number':'text'},{label:'Durum',key:'status',type:'status',options:['Açık','Tamamlandı']}]};
}
async function bind(api,agentId,app,s){
 const basePath='/api/dot-factory/agents/'+encodeURIComponent(agentId);
 const agent=(await api('GET','/api/dot-factory/state')).agents.find(a=>a.id===agentId);
 if(!agent)throw Error('Asistan bulunamadı.');
 const links=await api('GET',basePath+'/linked-apps');
 if(!links.linkedApps.some(a=>a.appId===app.id))await api('POST',basePath+'/linked-apps',{appId:app.id});
 const existing=agent.modules.find(m=>m.customStyle?.mobileLabApp===app.id);
 if(existing)return existing;
 try{return (await api('POST',basePath+'/modules',moduleFor(s,app))).module}
 catch(e){throw Error('Proje bağlandı. Kayıt modülü için tekrar dene. '+e.message)}
}
const css=`
:host,.lab{font:15px/1.5 system-ui;color:inherit;display:block;min-width:0}.lab{max-width:1220px;margin:auto;padding:18px 12px}
*{box-sizing:border-box}button,input,select,a{min-height:40px;cursor:pointer;padding:9px 14px;color:inherit;font:inherit;border:1px solid color-mix(in srgb,currentColor 24%,transparent);background:transparent;border-radius:13px}
input,select{min-width:0;max-width:100%}option{background:white;color:#13233b}button:hover,a:hover{box-shadow:0 0 0 2px #7593be}button:disabled{opacity:.55;cursor:wait}
:focus-visible{outline:3px solid #4087df}h2{margin:0;font-size:clamp(21px,3vw,32px);letter-spacing:-.8px}p{margin:8px 0;font-size:14px}.row{display:flex;gap:9px;align-items:center;flex-wrap:wrap;margin-bottom:12px}.row input{flex:1 1 150px}
.primary{background:#214ca0;color:white;border:0}
dialog{border:0;padding:20px;border-radius:22px;width:min(850px,96%);max-height:92%;color:#152440;background:#f8faff;box-shadow:0 15px 80px #08203a38}dialog::backdrop{background:#0a1536a8;backdrop-filter:blur(6px)}
.split{display:grid;grid-template-columns:minmax(0,360px) minmax(0,1fr);gap:22px;align-items:center}.close{float:right;margin-bottom:8px}small{font-size:12px}img{display:block;max-width:100%;margin:auto}a{display:inline-block}.full{max-height:none;width:100%;height:100%;max-width:none;padding:8px;border-radius:0}.full iframe{width:100%;height:calc(100% - 72px);border:0}.full .row{margin:0 75px 5px 0}.full .body{display:flex;flex-direction:column}.full iframe{flex:1;min-height:0}
@media(max-width:680px){.split{display:block;clear:both}.lab{padding:10px 3px}dialog{padding:12px}.row>*{max-width:100%}}
`;
function base(root){
 const shadow=root.shadowRoot||root.attachShadow({mode:'open'});
 shadow.innerHTML='<style>'+css+'</style><div class="lab"></div>';
 return shadow.querySelector('.lab');
}
function popup(){
 const root=document.createElement('div');document.body.append(root);
 const d=document.createElement('dialog');base(root).append(d);
 d.innerHTML='<button class="close">Kapat</button><div class="body"></div>';
 d.querySelector('button').onclick=()=>d.close();d.onclose=()=>root.remove();d.showModal();
 return d;
}
function qrLink(origin,id){return new URL('/?gm-preview='+encodeURIComponent(id),origin).href}
function showTransfer(app,api,release){
 const d=popup(),panel=d.querySelector('.body'),url=qrLink(location.origin,app.id);
 panel.innerHTML='<h2>Telefonda aç</h2><div class="split"><div><img alt="Özel proje QR kodu"><p>Aynı Gitmapp hesabıyla kameradan aç. Yalnızca kaydedilmiş sürüm görünür.</p></div><div><h3></h3><div class="row"><button class="primary">Uygulama</button><button disabled>Asistan QR</button></div><label>Kişisel asistan <select disabled><option value="">Asistan seç</option></select></label><p>Bağladığında bu proje ve ayrı bir kayıt modülü asistanına eklenir. Kayıt ekleyebilir, arayabilir ve durumunu değiştirebilirsin. Deneme verileri taşınmaz.</p><button disabled>Bağla ve becerileri ekle</button><p role="status"></p><button>Plan ve dağıtım</button></div></div>';
 panel.querySelector('h3').textContent=app.title;
 const [preview,agent,link,dist]=panel.querySelectorAll('button'),select=panel.querySelector('select'),img=panel.querySelector('img'),status=panel.querySelector('[role=status]');
 const setQR=(svg,text)=>{img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);img.nextElementSibling.textContent=text};
 preview.onclick=()=>setQR(w.GMProjectQR(url,{label:'Özel proje'}),'Telefonda aynı Gitmapp hesabıyla aç. Canlı izle, kaydedilen sürüm değişince ekranı yeniler ve geçici girişleri sıfırlar.');
 preview.onclick();dist.onclick=()=>{d.close();release()};
 const path=()=>'/api/dot-factory/agents/'+encodeURIComponent(select.value);
 const fail=e=>{status.textContent=e.message||'Bağlantı başarısız.'};
 select.onchange=()=>{link.disabled=!select.value;agent.disabled=true;status.textContent='';preview.onclick()};
 api('GET','/api/dot-factory/state').then(({agents})=>{
  for(const a of agents)select.add(new Option(a.name,a.id));
  if(!agents.length)status.textContent='Önce Asistanlar bölümünde bir asistan oluştur.';
  else select.disabled=false;
 }).catch(fail);
 link.onclick=async()=>{
  select.disabled=link.disabled=agent.disabled=true;
  status.textContent='Bağlanıyor…';
  try{
   await bind(api,select.value,app,DEFAULT_SPEC);
   status.textContent='Bağlandı. Asistan QR ile açabilirsin.';agent.disabled=false;
  }catch(e){fail(e);link.disabled=false}finally{select.disabled=false}
 };
 agent.onclick=async()=>{
  const key=select.value;agent.disabled=true;preview.disabled=true;
  try{
   const bundle=await api('GET',path()+'/mobile-bundle');
   if(key!==select.value||!d.open)return;
   if(!bundle.qrSvg?.trim().startsWith('<svg'))throw Error('Asistan QR kodu alınamadı.');
   setQR(bundle.qrSvg,'Kişisel asistanına erişim verir. Sadece kendi telefonunla okut, paylaşma.');
  }catch(e){fail(e)}finally{preview.disabled=false;if(key===select.value)agent.disabled=false}
 };
 return d;
}
function Mobile({api,user,ready,login}){
 w.React.useEffect(()=>{
  const id=new URL(location.href).searchParams.get('gm-preview');
  if(!ready||user||!id||!/^[\w-]{1,100}$/.test(id))return;
  login('Telefon önizlemesi için projeyi kaydettiğin hesapla giriş yap.');
 },[ready,user]);
 w.React.useEffect(()=>{
  const id=new URL(location.href).searchParams.get('gm-preview');
  if(!id||!user||!/^[\w-]{1,100}$/.test(id))return;
  const d=popup();d.classList.add('full');d.querySelector('.close').style.cssText='position:absolute;right:8px;top:8px';const body=d.querySelector('.body');body.style.height='100%';
  body.innerHTML='<div class="row"><button>Yenile</button><label><input type="checkbox"> Canlı izle</label><small role="status"></small></div><iframe title="Özel proje" sandbox="allow-scripts allow-forms" referrerpolicy="no-referrer"></iframe>';
  const frame=body.querySelector('iframe'),msg=body.querySelector('small'),live=body.querySelector('input');
  let busy=false,prev=null;
  async function refresh(){
   if(busy||!d.open)return;busy=true;
   try{
    const {app}=await api('GET','/api/apps/'+encodeURIComponent(id));
    if(!d.open)return;
    if(app.id!==id||!app.html)throw Error('Önizleme yok');
    if(prev!==app.html){frame.srcdoc=prev=app.html}
    msg.textContent=app.title;
   }catch{msg.textContent='Bu projeyi açamadık. Hesabını kontrol et.';live.checked=false;frame.srcdoc='';prev=null}
   finally{busy=false}
  }
  body.querySelector('button').onclick=refresh;
  live.onchange=()=>{if(live.checked)refresh()};
  refresh();const timer=setInterval(()=>{if(live.checked&&!document.hidden)refresh()},5000);
  d.addEventListener('close',()=>{clearInterval(timer);const u=new URL(location.href);u.searchParams.delete('gm-preview');history.replaceState(history.state,'',u)});
  return ()=>{clearInterval(timer);d.close()};
 },[user]);
 return null;
}
w.GMMobileTransfer={bind,moduleFor,qrLink,Mobile,showTransfer};
w.GMMobileLab=w.GMMobileTransfer;
})(window);
