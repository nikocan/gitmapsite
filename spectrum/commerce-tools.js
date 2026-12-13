// Standalone, session-only templates. No remote services or account data.
(function(root){
'use strict';
const entries=[
 ['margin','Sipariş kârı','E-ticaret','#1a6c50','#b9e0cd','Komisyonu, kargoyu ve reklamı düş. Bir siparişten ne kaldığını gör.','Kârlılık raporu','Başabaş fiyatı','Pazaryeri komisyonu'],
 ['ads','Reklam karşılaştırma','Reklam','#5f48ca','#c7c0ff','Kanalların harcama, ciro ve siparişlerini karşılaştır.','ROAS','CPA','Pazarlama raporu'],
 ['stock','Stok planı','E-ticaret','#a44620','#ffbe8c','Satış hızına göre stok gününü ve sipariş ihtiyacını hesapla.','Tedarik süresi','Stok raporu','Yeniden sipariş'],
 ['crm','Satış fırsatları','CRM','#245eb3','#add6ff','Adayları teklife ve satışa taşı. Açık teklif tutarını takip et.','Müşteri ilişkileri','Satış panosu','B2B'],
 ['creative','Kare metin atölyesi','Reklam','#993954','#f7c3ce','Bir üründen üç farklı reklam metni ve sahne akışı oluştur.','Reels','Pazarlama','Metin ve senaryo'],
 ['page','Ürün sayfası','UI/UX','#315d41','#d2dfad','Ürün kartını markana uyarla. Mobil görünümü ve sepeti dene.','E-ticaret','Web tasarım','Mobil UI UX'],
 ['report','Satış raporu','Raporlama','#5139b3','#d5cbfa','Satış satırlarını yapıştır. Kanal ve ürün bazında net ciroyu gör.','CSV','E-ticaret','Veri analizi'],
 ['bundle','Paket fiyatı','E-ticaret','#b04220','#ffd9ae','İndirim, set adedi ve kargo eşiğini aynı sepette karşılaştır.','Kampanya','Sepet','Fiyatlandırma'],
 ['saas','Abonelik analizi','SaaS','#03625c','#99dcd7','Yeni üyelerin ve iptallerin aylık gelire etkisini hesapla.','MRR','Kayıp oranı','SaaS raporu'],
 ['link','Kampanya bağlantısı','Online araçlar','#424cc1','#b7c4fb','Kanal bilgileri eklenmiş bir UTM bağlantısı hazırla ve kontrol et.','Reklam','Pazarlama','URL oluşturucu'],
 ['funnel','Dönüşüm hunisi','Raporlama','#9c3c78','#efb8da','Mağaza ziyaretinden siparişe kadar en çok kayıp yaşanan adımı bul.','E-ticaret','Sepet','Pazarlama analizi'],
 ['test','A/B karşılaştırma','Reklam','#2f5320','#caf378','İki reklamın tıklama ve satın alma oranlarını yan yana incele.','CTR','Dönüşüm','Pazarlama testi']
].map(([key,name,sector,accent,bg,summary,...features])=>({id:'commerce-'+key,key,name,sector,accent,bg,summary,features,commerce:true,type:'Panel'}));

function calculate(key,v){
 const div=(a,b)=>b>0?a/b:null;
 if(key==='margin'){
  const [price,cost,ship,fee,ad,pack]=v,expenses=cost+ship+pack,unit=price*(1-fee/100)-expenses;
  return [unit-ad,div(100*(unit-ad),price),div(expenses+ad,1-fee/100),unit,div(price,unit)];
 }
 if(key==='ads'){
  const [cost,revenue,orders]=v;return [div(revenue,cost),div(cost,orders)];
 }
 if(key==='stock'){
  const [qty,sold,days,lead,buffer,period,pending]=v,speed=sold/days;
  return [div(qty,speed),Math.ceil((lead+buffer)*speed),Math.max(0,Math.ceil((lead+buffer+period)*speed-qty-pending)),speed];
 }
 if(key==='bundle'){
  const [price,units,disc,cost,threshold,ship,fee]=v;
  const gross=price*units,net=gross*(1-disc/100),subsidy=net>=threshold?ship:0;
  return [net,net*(1-fee/100)-units*cost-subsidy,gross-net,subsidy,net/units];
 }
 if(key==='saas'){
  const [start,monthly,newly,lost]=v,active=start+newly-lost;
  return [active*monthly,active,(newly-lost)*monthly,div(100*lost,start)];
 }
 if(key==='funnel')return v.map((n,i)=>i?div(100*(v[i-1]-n),v[i-1]):div(100*v[3],v[0]));
 if(key==='test')return [div(100*v[1],v[0]),div(100*v[2],v[1]),div(100*v[2],v[0])];
}
function sales(input){
 const rows=input.trim().split(/\r?\n/).filter(x=>x.trim());
 if(!rows.length||rows.length>5000)throw Error('1 ile 5.000 arasında satış satırı gir.');
 return rows.map((r,i)=>{
  const [channel,item,qty,amount,refund,...extra]=r.split(r.includes('\t')?'\t':';').map(x=>x.trim());
  if(!item||!channel||extra.length||!/^\d{1,7}$/.test(qty)||![amount,refund].every(x=>/^\d{1,9}([,.]\d{1,2})?$/.test(x)))
   throw Error((i+1)+'. satırdaki beş alanı kontrol et. Tutarları binlik ayırıcı olmadan yaz.');
  const cents=x=>Math.round(Number(x.replace(',','.'))*100);
  return {channel,item,qty:+qty,net:cents(amount)-cents(refund)};
 });
}
function campaignLink(url,source,medium,name,content){
 if(![url,source,medium,name].every(x=>x.trim()))throw Error('Adres, kaynak, araç ve kampanya gerekli.');
 let u;try{u=new URL(url.trim())}catch{}
 if(!u||!/^https?:$/.test(u.protocol)||u.username||u.password)throw Error('Kullanıcı bilgisi içermeyen bir https veya http adresi gir.');
 for(const [key,val] of Object.entries({utm_source:source,utm_medium:medium,utm_campaign:name,utm_content:content})){
  if(val.trim())u.searchParams.set(key,val.trim());else u.searchParams.delete(key);
 }
 return u.href;
}
const css='*{box-sizing:border-box}body{margin:0;background:#f5f6f8;color:#1b2127;font:16px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",Arial,sans-serif}main{max-width:1140px;margin:auto;padding:clamp(16px,4vw,50px)}header,.line{display:flex;align-items:center;gap:12px;justify-content:space-between;flex-wrap:wrap}header{padding-bottom:20px;border-bottom:1px solid #d9dfe2}h1,h2,h3,p{margin:0;overflow-wrap:anywhere}h1{font-size:clamp(27px,4vw,44px);line-height:1.1;letter-spacing:-.05em;margin:24px 0 8px}h2{font-size:20px;letter-spacing:-.025em}h3{font-size:17px}p,small{color:#56606d}small{font-size:14px}header b{letter-spacing:-.4px}header b:before{display:inline-block;content:"";width:14px;height:14px;border-radius:50% 50% 0 50%;background:var(--ac);margin-right:9px}section,article,.card{background:white;border-radius:20px;border:1px solid #e1e5e7;padding:clamp(16px,2.2vw,26px);min-width:0}.cols,.tiles,.fields,#work{display:grid;gap:18px;align-items:start}.cols{grid-template-columns:1fr 1fr}.tiles{grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}.fields{grid-template-columns:repeat(2,minmax(0,1fr));gap:15px}#work{margin-top:24px}label{display:grid;gap:6px;min-width:0;color:#45525c;font-size:14px;font-weight:500}button,select,input,textarea{font:inherit;font-size:16px;color:#1d252e;border-radius:11px;min-height:44px;width:100%;min-width:0;background:#fff;border:1px solid #cfd6da;padding:10px 12px}button,select{cursor:pointer}button{background:var(--ac);color:#fff;width:auto;font-weight:600;font-size:14px;border-color:transparent}button:hover{filter:brightness(.91)}button.alt{background:#f2f4f6;color:#263039;border-color:#e2e7eb}button[aria-pressed=true]{background:var(--ac);color:#fff}button:disabled{opacity:.45;cursor:default}:focus-visible{outline:3px solid #497ef1;outline-offset:2px}textarea{resize:vertical}.stack{display:grid;gap:16px;min-width:0}.metric{background:var(--ac);color:white;padding:24px;border-radius:17px;overflow-wrap:anywhere}.metric small{color:white}.metric strong{display:block;font-size:clamp(28px,4vw,44px);line-height:1.15;letter-spacing:-.04em;margin:7px 0}.metric .track{background:#ffffff36}.metric .track i{background:var(--bg)}.track{height:10px;border-radius:10px;overflow:hidden;background:#e9edf0}.track i{height:100%;display:block;border-radius:10px;background:var(--ac)}.stat{display:flex;flex-wrap:wrap;gap:6px;align-items:baseline;justify-content:space-between;padding-bottom:10px;border-bottom:1px solid #e5e9ed;overflow-wrap:anywhere}.stat b{font-size:19px;letter-spacing:-.4px}.notice{padding:14px;background:#eff2f5;border-radius:12px;font-size:14px;color:#404c57}.warn{background:#fff1e7;color:#883500}output{display:block;overflow-wrap:anywhere}footer{margin-top:24px;font-size:14px;color:#596671}article{padding:15px;border-radius:15px}.pill{display:inline-block;padding:5px 10px;font-size:13px;font-weight:600;border-radius:99px;background:#e9edf1;color:#44505e}#work>*{min-width:0}.big{font-weight:650;font-size:28px;letter-spacing:-.9px;overflow-wrap:anywhere}.preview{padding:20px;border-radius:17px;min-width:0;overflow-wrap:anywhere}.preview p,.preview h2{color:inherit}.preview h2{font-size:clamp(22px,3vw,36px);line-height:1.14}.preview button{background:#171a1e;color:#fff}.product{display:grid;place-items:center;min-height:166px;border-radius:15px;background-size:cover;background-position:center}.bottle{font-family:Georgia,serif;background:linear-gradient(90deg,#5f270c,#e6a749 30%,#9d420e 85%,#632607);border-radius:15px 15px 7px 7px;padding:23px 0 12px;width:85px;text-align:center;margin-top:30px;box-shadow:9px 15px 20px #0003}.bottle:before{display:block;content:"";background:linear-gradient(90deg,#222,#555,#111);width:43px;height:33px;margin:-54px auto 21px;border-radius:6px 6px 0 0}.bottle b{display:block;padding:18px 4px;font-size:16px;background:#fff5dc;color:#21170c}input[type=color]{padding:3px}.stack>button{width:100%}.line>*{min-width:0}#rows article{overflow-wrap:anywhere}#rows h3{margin-bottom:8px}.tools{display:flex;gap:8px;flex-wrap:wrap}.tools>*{flex:1}.wide{grid-column:1/-1}@media(max-width:760px){.cols,.tiles{grid-template-columns:1fr}header{gap:6px}.metric{padding:18px}.fields{gap:12px}header b{font-size:15px}main{padding-bottom:calc(24px + env(safe-area-inset-bottom))}}@media(max-width:390px){.fields{grid-template-columns:1fr}.fields label{gap:3px}.stack{gap:12px}}';
function run(meta,calculate,sales,campaignLink){
 let readExtra=()=>null,checkExtra=x=>x===null,writeExtra=()=>{};
 const $=id=>document.getElementById(id),page=$('work'),key=meta.key;
 const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const fmt=(v,s='')=>v==null||!Number.isFinite(v)?'—':v.toLocaleString('tr-TR',{maximumFractionDigits:2})+s,tl=v=>fmt(v,' TL'),pct=v=>v==null?'—':'%'+fmt(v);
 const metric=(l,v)=>'<div class="metric"><small>'+l+'</small><strong>'+v+'</strong></div>',stat=(l,v)=>'<div class="stat"><span>'+l+'</span><b>'+v+'</b></div>',bar=p=>'<div class="track"><i style="width:'+Math.min(100,Math.max(0,p||0))+'%"></i></div>',note=(t,w=false)=>'<div class="notice '+(w?'warn':'')+'">'+t+'</div>';
 const text=(label,id,s='')=>'<label>'+label+'<input id="'+id+'" maxlength="160" value="'+esc(s)+'"></label>',num=(l,id,v,max=1e9,step='any',min=0)=>'<label>'+l+'<input type="number" required min="'+min+'" max="'+max+'" step="'+step+'" id="'+id+'" value="'+v+'"></label>';
 const val=id=>$(id).value.trim(),read=ids=>ids.map(id=>{let el=$(id);if(!el.checkValidity())throw Error('“'+el.parentElement.firstChild.textContent+'” alanına '+(el.step==='1'?'tam sayı ':'')+el.min+' – '+fmt(+el.max)+' aralığında bir değer gir.');return +el.value});
 const layout=(form,sub='Girdiler')=>{page.innerHTML='<div class="cols"><section class="stack"><h2>'+sub+'</h2>'+form+'</section><output id="out" class="stack" aria-live="polite"></output></div>'};
 function update(fn){const redraw=()=>{try{$('out').innerHTML=fn()}catch(e){$('out').innerHTML=note(esc(e.message),true)}};page.oninput=redraw;page.onchange=redraw;redraw();return redraw}
 const forms={
  margin:[['Satış fiyatı (TL)',349],['Ürün maliyeti (TL)',95],['Kargo (TL)',52],['Komisyon (%)',18,100],['Reklam / sipariş (TL)',66],['Ambalaj (TL)',9]],
  stock:[['Eldeki adet',186],['Satılan adet',420],['Gözlem süresi (gün)',30],['Tedarik süresi (gün)',10],['Güvenlik payı (gün)',5],['Ek stok hedefi (gün)',14],['Yoldaki adet',40]],
  bundle:[['Birim fiyat (TL)',290],['Set içi adet',3,10000],['İndirim (%)',15,100],['Birim maliyet (TL)',105],['Ücretsiz kargo eşiği (TL)',600],['Kargo (TL)',60],['Komisyon (%)',18,100]],
  saas:[['Dönem başı üye',240],['Aylık ücret (TL)',299],['Yeni üye',36],['İptal eden eski üye',12]],
  funnel:[['Ziyaretçi',24000],['Ürünü gören',16200],['Sepete ekleyen',3200],['Satın alan',1050]]
 };
 if(forms[key]){
  const fields=forms[key],ids=fields.map((_,i)=>'n'+i);
  layout('<div class="fields">'+fields.map(([l,x,max],i)=>num(l,ids[i],x,max,key==='stock'||key==='funnel'||key==='saas'&&i!==1||key==='bundle'&&i===1?1:'any',key==='stock'&&i===2||key==='bundle'&&i===1?1:0)).join('')+'</div>',({margin:'Bir sipariş',stock:'Ürün hareketi',bundle:'Set ve indirim',saas:'Tek fiyatlı plan',funnel:'Aynı dönemde tekil kişiler'})[key]);
  update(()=>{
   const v=read(ids),[a,b,c,d,e]=calculate(key,v);
   if(key==='margin')return metric('Sipariş katkısı',tl(a))+'<section class="stack">'+stat('Katkı oranı',pct(b))+stat('Başabaş fiyatı',tl(c))+stat('Reklama kalan tutar',tl(d))+stat('Başabaş ROAS',fmt(e,'×'))+note(d<=0?'Reklamdan önce de pozitif katkı kalmıyor.':a<0?'Girdiğin reklam gideri katkıyı aşıyor.':'Başabaş fiyatı, sipariş başına reklam gideri sabit tutularak hesaplandı.',a<0)+'</section>'+note('Aynı vergi bazında tutarlar gir. Sabit giderler, iadeler ve vergiler hariçtir. Net işletme kârını göstermez.');
   if(key==='stock')return metric('Bugünkü stokla kalan süre',a===null?'Satış yok':fmt(a,' gün'))+'<section class="stack">'+stat('Günlük satış',fmt(d,' adet'))+stat('Sipariş eşiği',fmt(b,' adet'))+stat('Hedef için ek sipariş',fmt(c,' adet'))+note(a==null?'Tahmin için satış verisi gir.':a<v[3]?'Mevcut stok tedarik süresinden önce bitebilir. Yoldaki ürünlerin gelişini kontrol et.':v[0]+v[6]<=b?'Sipariş eşiğine geldin.':'Stok ve yoldaki adet, sipariş eşiğinin üzerinde.',a!==null&&a<v[3])+'</section>'+note('Hedef miktar, tedarik süresi, güvenlik payı ve ek stok günlerinin toplamına dayanır. Yoldaki ürünlerin zamanında varacağı varsayılır.');
   if(key==='bundle')return metric('İndirimli sepet',tl(a))+'<section class="stack">'+stat('Müşteri tasarrufu',tl(c))+stat('Birim satış fiyatı',tl(e))+stat('Satıcının kargosu',tl(d))+stat('Set katkısı',tl(b))+note(a>=v[4]?'Ücretsiz kargo devrede.':'Ücretsiz kargoya '+tl(v[4]-a)+' kaldı. Eşik altında kargoyu alıcı ödüyor.')+'</section>'+note('Katkı hesabında ürün, komisyon ve satıcının ödediği kargo düşülür. Reklam ve vergi hariçtir.');
   if(key==='saas'){if(v[3]>v[0])throw Error('İptaller dönem başındaki üye sayısını aşamaz.');return metric('Aylık tekrarlayan gelir (MRR)',tl(a))+'<section class="stack">'+stat('Dönem sonu üye',fmt(b))+stat('Aylık gelir farkı',tl(c))+stat('Üye kaybı',pct(d))+stat('Yıllık karşılık',tl(a*12))+'</section>'+note('Tüm üyeler aynı aylık ücreti öder. İptal oranı dönem başı üye sayısına göre hesaplanır. Yıllık karşılık mevcut MRR × 12’dir.')}
   if(v.some((n,i)=>i&&n>v[i-1]))throw Error('Her aşama bir öncekinin alt kümesi olmalı.');
   const losses=[b,c,d],peak=Math.max(...losses.filter(x=>x!==null)),i=losses.indexOf(peak);
   return metric('Ziyaretten satışa',pct(a))+'<section class="stack">'+v.map((n,j)=>'<div>'+stat(fields[j][0],fmt(n))+bar(v[0]?100*n/v[0]:0)+(j?'<small>Önceki adımdan kayıp '+pct(losses[j-1])+'</small>':'')+'</div>').join('')+note(i<0?'Ziyaretçi sayısını gir.':peak===0?'Adımlar arasında kayıp yok.':'En yüksek oransal kayıp · '+fields[i][0]+' / '+fields[i+1][0]+' · '+pct(peak))+'</section>';
  });
 }
 if(key==='ads'||key==='test'){
  const test=key==='test',names=test?['A · Ürün','B · Dokusu']:['Meta','Google','Pazaryeri'];
  const fields=test?['Gösterim','Tıklama','Sipariş']:['Harcama (TL)','Satış geliri (TL)','Sipariş'];
  const rows=test?[[18000,720,54],[16600,805,48]]:[[12000,46800,140],[9000,40500,92],[6000,15900,48]];
  page.innerHTML='<div class="'+(test?'cols':'tiles')+'">'+rows.map((values,j)=>'<section class="stack">'+text(test?'Varyasyon':'Kanal','label'+j,names[j])+values.map((n,i)=>num(fields[i],'n'+j+i,n,1e9,test||i===2?1:'any')).join('')+'<div class="stack" id="chart'+j+'"></div></section>').join('')+'</div><output class="stack" id="out" aria-live="polite"></output>';
  if(!test){
   const goal=document.createElement('section');
   goal.className='stack';
   goal.innerHTML='<div class="fields">'+num('Reklam öncesi katkı oranı (%)','contribution',35,100)+
   '<div>'+note('Varsayım tüm kanallara uygulanır. Satıştan ürün, kargo ve komisyon giderlerini düştükten sonra kalan yüzdeyi gir.')+'</div></div>';
   page.prepend(goal);
  }
  update(()=>{
   rows.forEach((_,j)=>$('chart'+j).replaceChildren());
   const data=rows.map((_,j)=>read([0,1,2].map(i=>'n'+j+i)));
   if(test&&data.some(([a,b,c])=>a<b||b<c))throw Error('Gösterim ≥ tıklama ≥ sipariş olmalı.');
   const rate=test?0:read(['contribution'])[0]/100;
   const result=data.map(v=>calculate(key,v)),rank=result.map(x=>x[test?2:0]),best=Math.max(...rank.filter(x=>x!==null));
   result.forEach(([a,b,c],j)=>$('chart'+j).innerHTML=metric(test?'Gösterimden satışa':'ROAS',test?pct(c):fmt(a,'×'))+bar(best>0?100*rank[j]/best:0)+(test?stat('Tıklama oranı',pct(a))+stat('Tıklamadan satışa',pct(b)):stat('Sipariş maliyeti',tl(b))+stat('Reklam sonrası katkı',tl(data[j][1]*rate-data[j][0]))+note(data[j][1]*rate<data[j][0]?'Katkı reklamı karşılamıyor.':data[j][1]*rate===data[j][0]?'Katkı sıfır.':'Reklam gideri karşılanıyor.',data[j][1]*rate<data[j][0])));
   const winners=names.map((_,i)=>rank[i]===best?esc(val('label'+i)||names[i]):'').filter(Boolean);
   const sums=data.reduce((p,c)=>p.map((n,i)=>n+c[i]),[0,0,0]);
   return '<section class="stack">'+(test?'':stat('Toplam harcama',tl(sums[0]))+stat('Toplam ROAS',fmt(calculate('ads',sums)[0],'×'))+stat('Başabaş ROAS',rate?fmt(1/rate,'×'):'—')+stat('Reklam sonrası toplam katkı',tl(sums[1]*rate-sums[0])))+note((winners.length?'En yüksek '+(test?'satış oranı':'ROAS')+' · '+winners.join(' ve ')+'.':'Karşılaştırma için veri yetersiz.')+' '+(test?'Bu, gözlenen oranların karşılaştırmasıdır. İstatistiksel anlamlılık testi yapılmadı.':'ROAS, satış gelirinin harcamaya oranıdır. Aynı siparişi iki kanala yazma. Sıfır payda çizgiyle gösterilir.'))+'</section>';
  });
 }

 if(key==='link'){
  layout(text('Hedef sayfa','url','https://example.com/bakim?boy=30')+'<div class="fields">'+text('Kaynak','src','instagram')+text('Araç','med','paid_social')+text('Kampanya','camp','kış-bakımı')+text('İçerik (isteğe bağlı)','ad','video-a')+'</div>','UTM etiketleri');
  update(()=>{const url=campaignLink(...['url','src','med','camp','ad'].map(val));return '<section class="stack"><h2>Etiketli bağlantı</h2><textarea aria-label="Oluşturulan bağlantı" readonly rows="5" id="result">'+esc(url)+'</textarea><button id="selectLink">Bağlantıyı seç</button>'+note('Seçili metni kopyalayabilirsin. Sayfa ziyaret edilmez. Mevcut UTM alanları güncellenir. Kişisel bilgi ekleme.')+'</section>'});
  page.onclick=e=>{if(e.target.id==='selectLink'){$('result').focus();$('result').select();$('result').setSelectionRange(0,$('result').value.length)}};
 }
 if(key==='report'){
  const source='Mağaza;Bakım yağı;42;12558;598\nPazaryeri;Serum;28;9772;349\nWeb;Bakım yağı;33;9867;0\nMağaza;Serum;12;4188;349\nPazaryeri;Bakım yağı;13;3887;0';
  layout('<label>Net adet ve tutar satırları<textarea id="csv" rows="8" maxlength="250000">'+source+'</textarea></label>'+note('Excel’den yapıştır veya UTF-8 dosya seç. Dosyada ilk satır Kanal ile başlayan bir başlık olabilir. Sırasıyla kanal, ürün, net adet, brüt satış TL ve iade TL. Ayraç olarak sekme veya noktalı virgül kullan. Tutarlar satır toplamıdır.')+'<label>Gruplama<select id="sort"><option value="channel">Kanala göre</option><option value="item">Ürüne göre</option></select></label><button id="blank" class="alt">Satırları seç</button>','Satış verisi');
  $('blank').onclick=()=>$('csv').select();
  update(()=>{
   const input=sales(val('csv')),groups=new Map();
   let net=0,qty=0;
   for(const r of input){const k=r[val('sort')],g=groups.get(k)||{qty:0,net:0};g.net+=r.net;g.qty+=r.qty;net+=r.net;qty+=r.qty;groups.set(k,g)}
   const sorted=[...groups].sort((x,y)=>y[1].net-x[1].net),max=Math.max(...sorted.map(x=>Math.abs(x[1].net)));
   return metric('İade sonrası ciro',tl(net/100))+'<section class="stack">'+stat('Net adet',fmt(qty))+sorted.slice(0,50).map(([n,r])=>'<div>'+stat(esc(n),tl(r.net/100))+(r.net>=0?bar(max?100*r.net/max:0):note('İadeler satışı aştı.',true))+'<small>'+fmt(r.qty)+' adet</small></div>').join('')+(sorted.length>50?note('İlk 50 grup gösteriliyor. Toplam tüm satırları içeriyor.'):'')+'<label>Raporu kopyala<textarea readonly rows="4" id="summary">'+esc(['Grup\tNet adet\tNet ciro (TL)',...sorted.map(([n,r])=>[(/^[=+@-]/.test(n)?"'":'')+n,r.qty,(r.net/100).toFixed(2).replace('.',',')].join('\t'))].join('\n'))+'</textarea></label></section>';
  });
  page.onclick=e=>{if(e.target.id==='summary')e.target.select()};
 }
 if(key==='crm'){
  const stages=['Yeni aday','Teklif','Kazanıldı'],list=[['Kuzey Mağaza',12600,0,'İlk görüşme'],['Ada Market',8400,0,'Katalog isteği'],['Lale Eczanesi',24000,1,'Dönüş bekleniyor'],['Deniz Kozmetik',17500,2,'Sipariş alındı']];
  page.innerHTML='<section class="stack"><div class="fields">'+text('Firma takma adı','org')+num('Fırsat tutarı (TL)','amt',5000)+text('Sonraki adım','task')+'<label>Aşama<select id="phase">'+stages.map((s,i)=>'<option value="'+i+'">'+s+'</option>').join('')+'</select></label></div><div class="line"><small>Gerçek iletişim bilgisi girme.</small><button id="add">Fırsat ekle</button></div><output id="err" role="alert"></output></section><div class="tiles" id="rows"></div><output id="out" aria-live="polite"></output>';
  function draw(){
   const sum=i=>list.reduce((a,r)=>a+(r[2]===i?r[1]:0),0);
   $('rows').innerHTML=stages.map((s,i)=>'<section class="stack" style="background:'+['#eaf2ff','#f7f1df','#e2f3eb'][i]+'"><h2>'+s+'</h2><b>'+tl(sum(i))+'</b>'+list.map(([n,a,status,m],j)=>status!==i?'':'<article class="stack"><h3>'+esc(n)+'</h3>'+tl(a)+'<p>'+esc(m)+'</p><label>Aşama<select data-move="'+j+'">'+stages.map((label,k)=>'<option value="'+k+'" '+(k===i?'selected':'')+'>'+label+'</option>').join('')+'</select></label><button class="alt" data-edit="'+j+'">Düzenle</button></article>').join('')+'</section>').join('');
   $('out').innerHTML=metric('Açık fırsatlar',tl(sum(0)+sum(1)))+note('Kazanılan tutar · '+tl(sum(2))+' / '+list.length+' fırsat. Bu pano oturumluk bir örnektir.');
  }
  let edit=-1;
  readExtra=()=>({list,edit});
  checkExtra=obj=>obj&&Array.isArray(obj.list)&&obj.list.length<=1000&&Number.isInteger(obj.edit)&&obj.edit>=-1&&obj.edit<obj.list.length&&obj.list.every(r=>Array.isArray(r)&&r.length===4&&typeof r[0]==='string'&&r[0].trim()&&r[0].length<=160&&Number.isFinite(r[1])&&r[1]>=0&&r[1]<=1e9&&[0,1,2].includes(r[2])&&typeof r[3]==='string'&&r[3].length<=160);
  writeExtra=obj=>{list.splice(0,list.length,...obj.list);edit=obj.edit;$('err').textContent='';$('add').textContent=edit<0?'Fırsat ekle':'Değişiklikleri kaydet';draw()};
  const clear=document.createElement('button');clear.textContent='Panoyu boşalt';clear.className='alt';$('add').before(clear);
  clear.onclick=()=>{$('err').innerHTML='<div class="tools"><button id="erase">Tüm kayıtları kaldır</button><button id="keep" class="alt">Vazgeç</button></div>';
   $('keep').onclick=()=>$('err').replaceChildren();
   $('erase').onclick=()=>{list.length=0;edit=-1;$('err').replaceChildren();$('org').value=$('task').value='';$('amt').value='0';$('phase').value='0';$('add').textContent='Fırsat ekle';$('mode').textContent='Boş pano';draw()};
  };
  $('rows').onchange=e=>{if(e.target.hasAttribute('data-move')){list[+e.target.dataset.move][2]=+e.target.value;if(edit===+e.target.dataset.move)$('phase').value=e.target.value;draw()}};
  $('rows').onclick=e=>{if(e.target.hasAttribute('data-edit')){edit=+e.target.dataset.edit;const [n,a,status,m]=list[edit];$('org').value=n;$('amt').value=a;$('task').value=m;$('phase').value=status;$('add').textContent='Değişiklikleri kaydet';$('org').focus()}};
  $('add').onclick=()=>{if(!val('org')||!$('amt').checkValidity())return $('err').textContent='Firma adı ve geçerli bir tutar gir.';const item=[val('org'),+val('amt'),+val('phase'),val('task')];if(edit===-1&&list.length>=1000)return $('err').textContent='Pano 1.000 fırsatla sınırlı.';if(edit===-1)list.unshift(item);else list[edit]=item;edit=-1;$('org').value=$('task').value=$('err').textContent='';$('add').textContent='Fırsat ekle';draw()};draw();
 }
 if(key==='creative'){
  layout(text('Ürün','brand','Saf Argan Yağı')+text('Hedef kitle','audience','Sade bakım sevenler')+text('Öne çıkan özellik','claim','Soğuk sıkım')+text('Eylem çağrısı','cta','Ürünü incele')+'<label>Anlatım<select id="voice"><option>Samimi</option><option>Sade</option></select></label>'+note('Yerel metin şablonları kullanılır. Ürün iddialarını kontrol et. Otomatik paylaşım yapılmaz.'),'Reklam özeti');
  update(()=>{
   const [b,a,c,t]=['brand','audience','claim','cta'].map(id=>esc(val(id)));if(!b||!t)throw Error('Ürün ve çağrı metnini doldur.');
   const simple=val('voice')==='Sade';
   return [['Sosyal medya',simple?b+' · '+c+'. '+t+'.':a+' için bir öneri. '+b+' ile tanış. '+c+'. '+t+'.'],['Ürün başlığı',b+' | '+c+' | '+a+' için'],['15 saniyelik video','0–3 sn · '+(simple?'Ürünü göster.':'Yakından bakmaya ne dersin?')+'\n3–8 sn · '+b+' · '+c+'\n8–12 sn · '+a+' için bir kullanım anı.\n12–15 sn · '+t+'.']].map(([l,x],i)=>'<section class="stack"><label>'+l+'<textarea rows="'+(i===2?5:3)+'">'+x+'</textarea></label></section>').join('')+note('Metinleri düzenleyebilirsin. Özet değiştiğinde öneriler yeniden yazılır.');
  });
  readExtra=()=>Array.from($('out').querySelectorAll('textarea'),e=>e.value);
  checkExtra=a=>Array.isArray(a)&&a.length===3&&a.every(x=>typeof x==='string'&&x.length<=20000);
  writeExtra=a=>$('out').querySelectorAll('textarea').forEach((e,i)=>e.value=a[i]);
  page.oninput=page.onchange=(()=>{const refresh=page.oninput;return e=>{if(!e.target.closest('output'))refresh()}})();
 }
 if(key==='page'){
  layout(text('Marka','brand','Mira')+text('Ürün adı','name','Bakım yağı')+text('Alt başlık','desc','Günlük bakım serisi · 30 ml')+num('Fiyat (TL)','price',329)+text('Düğme metni','button','Sepete ekle')+'<div class="fields"><label>Arka plan<input type="color" id="color" value="#eee2c9"></label><label>Yazı tipi<select id="font"><option value="Georgia">Klasik</option><option value="Arial">Modern</option></select></label></div><label>Görünüm<select id="width"><option value="360">Mobil</option><option value="680">Geniş</option></select></label><label>Ürün fotoğrafı<input type="file" id="file" accept="image/jpeg,image/png,image/webp"></label><small id="help">Fotoğraf yalnız bu önizlemede kullanılır.</small>','Kart tasarımı');
  let count=0,photo='';
  readExtra=()=>count;
  checkExtra=n=>Number.isInteger(n)&&n>=0&&n<=100000;
  writeExtra=n=>{count=n;if(photo)URL.revokeObjectURL(photo);photo='';$('file').value='';$('help').textContent='Gerekiyorsa ürün fotoğrafını yeniden seç.';refresh()};
  const refresh=update(()=>{
   const color=val('color'),p=read(['price'])[0],brand=esc(val('brand')),rgb=color.slice(1).match(/../g).map(x=>parseInt(x,16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4),light=rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722;
   return '<div class="preview stack" style="width:100%;max-width:'+val('width')+'px;margin:auto;background:'+color+';color:'+(light>.179?'#000':'#fff')+'"><b>'+brand+'</b><div class="product" style="background-image:'+(photo?'url('+photo+')':'linear-gradient(130deg,#ffffff55,#0001)')+'">'+(photo?'':'<div class="bottle"><b>'+brand.slice(0,24)+'</b></div>')+'</div><h2 style="font-family:'+val('font')+'">'+esc(val('name'))+'</h2><p>'+esc(val('desc'))+'</p><b>'+tl(p)+'</b><button id="cart">'+esc(val('button')||'Ekle')+'</button></div><section class="stack">'+stat('Sepet · '+count+' adet',tl(count*p))+'<button id="reset" class="alt" '+(!count?'disabled':'')+'>Sepeti boşalt</button><small>Örnek ürün kartı. Ödeme alınmaz.</small></section>';
  });
  page.onclick=e=>{if(['cart','reset'].includes(e.target.id)){count=e.target.id==='cart'?count+1:0;refresh()}};
  $('file').onchange=e=>{const f=e.target.files[0];if(!f)return;if(!['image/jpeg','image/png','image/webp'].includes(f.type)||f.size>8000000){$('help').textContent='En fazla 8 MB JPEG, PNG veya WebP seç.';return}if(photo)URL.revokeObjectURL(photo);photo=URL.createObjectURL(f);$('help').textContent='Cihazındaki fotoğraf önizlemede.';refresh()};
 }
 const summary=document.createElement('section');
 summary.className='stack';
 summary.innerHTML='<div class="line"><h2>Çalışma özeti</h2><button class="alt" type="button">Metni hazırla</button></div><label hidden>Sonuçları kopyalamak için seç<textarea readonly rows="8"></textarea></label>';
 const target=summary.querySelector('textarea'),label=summary.querySelector('label');
 label.style.display='none';
 summary.querySelector('button').onclick=()=>{
  const rows=[meta.name+' · '+$('mode').textContent];
  const walk=el=>{
   if(el.nodeType===3){const value=el.textContent.trim();if(value)rows.push(value);return}
   if(el.nodeType!==1||el.hidden||el.tagName==='BUTTON'||el.type==='file')return;
   if(el.tagName==='SELECT'){rows.push(el.selectedOptions[0]?.textContent||'');return}
   if(el.tagName==='INPUT'||el.tagName==='TEXTAREA'){if(el.id!=='summary')rows.push(el.value);return}
   el.childNodes.forEach(walk);
  };
  walk(page);target.value=rows.join('\n');label.hidden=false;label.style.display='grid';target.focus();target.select();
 };
 const invalidate=()=>{target.value='';label.hidden=true;label.style.display='none'};
 page.addEventListener('input',invalidate);page.addEventListener('change',invalidate);page.addEventListener('click',e=>{if(e.target.closest('button'))invalidate()});
 page.after(summary);summary.style.marginTop='18px';
  // Keep this document self-contained, including in a sandbox with no storage access.
 const archive=document.createElement('section');
 archive.className='stack';
 const preview=!!document.querySelector('meta[name="gitmapp-demo"]');
 archive.innerHTML='<h2>Çalışma dosyası</h2>'+note('Girdiğin metinler ve sayılar dosyaya eklenir. Cihazdan seçilen ürün fotoğrafı dahil edilmez. Kişisel bilgi kullanma.')+
 '<div class="tools"><button id="backup">'+(preview?'Verileri göster':'JSON indir')+'</button><button class="alt" id="restore">Dosya aç</button></div><input id="workFile" hidden type="file" aria-label="Çalışma dosyası" accept=".json,application/json"><div id="review" class="stack"></div><small id="status" role="status"></small>';
 summary.after(archive);archive.style.marginTop='18px';
 const controls=()=>Array.from(page.querySelectorAll('input[id]:not([type=file]),select[id],textarea[id]:not([readonly])'));
 const dataFields=()=>Object.fromEntries(controls().map(el=>[el.id,el.value]));
 const backup=()=>({format:'gitmapp-tools-1',tool:key,fields:dataFields(),extra:readExtra()});
 function restoreFile(obj){
  if(!obj||obj.format!=='gitmapp-tools-1'||obj.tool!==key||!obj.fields||Array.isArray(obj.fields))throw Error('Bu dosya açık araca ait değil.');
  const fields=controls();
  if(Object.keys(obj.fields).length!==fields.length)throw Error('Dosyadaki alan sayısı farklı.');
  for(const el of fields){
   const raw=obj.fields[el.id];if(typeof raw!=='string'||raw.length>(el.maxLength>0?el.maxLength:300))throw Error('Alan biçimi geçersiz.');
   const copy=el.cloneNode(true);copy.value=raw;
   if(copy.value!==raw||!copy.checkValidity()||copy.tagName==='SELECT'&&copy.selectedIndex<0)throw Error('Dosyada geçersiz bir değer var.');
  }
  if(key==='report')sales(obj.fields.csv);
  if(!checkExtra(obj.extra))throw Error('Ek kayıtlar doğrulanamadı.');
  return ()=>{
   for(const el of fields)el.value=obj.fields[el.id];
   if(key!=='crm')fields[0].dispatchEvent(new Event('input',{bubbles:true}));
   writeExtra(obj.extra);invalidate();$('mode').textContent='Dosyadan açıldı';
   $('review').replaceChildren();$('status').textContent='Çalışma bu cihazda açıldı.';
  };
 }
 $('backup').onclick=()=>{
  const current=backup();
  try{restoreFile(current)}catch(e){$('status').textContent='Kaydetmeden önce alanları kontrol et. '+e.message;return}
  const data=JSON.stringify(current,null,2);
  if(preview){
   $('review').innerHTML='<label>JSON olarak kopyala<textarea readonly id="copyJson" rows="6"></textarea></label>';
   $('copyJson').value=data;$('copyJson').select();$('status').textContent='Bu verileri .json dosyası olarak saklayabilirsin.';return;
  }
  saveFile(data,'json','application/json');
 };
 function saveFile(text,ext,mime){
  const a=document.createElement('a'),url=URL.createObjectURL(new Blob([text],{type:mime}));
  a.href=url;a.download='Gitmapp-'+meta.key+'.'+ext;document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),60000);
 }
 $('restore').onclick=()=>$('workFile').click();
 $('workFile').onchange=async e=>{
  const file=e.target.files[0];e.target.value='';if(!file)return;
  $('review').replaceChildren();$('status').textContent='';
  try{
   if(file.size>3000000)throw Error('En fazla 3 MB dosya seç.');
   const apply=restoreFile(JSON.parse(await file.text()));
   $('review').innerHTML=note('Bu aracın açık verileri değiştirilecek. Devam edilsin mi?')+'<div class="tools"><button id="applyBackup">Dosyayı uygula</button><button class="alt" id="rejectBackup">Vazgeç</button></div>';
   $('applyBackup').onclick=apply;$('rejectBackup').onclick=()=>$('review').replaceChildren();
  }catch(e){$('status').textContent=(e instanceof SyntaxError?'JSON okunamadı.':e.message)+' Mevcut veriler korundu.'}
 };
 if(key==='report'){
  const tools=document.createElement('div');tools.className='tools';tools.innerHTML='<button id="salesLoad" class="alt">CSV veya TSV seç</button><input hidden aria-label="Satış verisi dosyası" type="file" id="salesFile" accept=".csv,.tsv,.txt">'+(preview?'':'<button id="salesDownload">Raporu indir</button>');
  $('blank').after(tools);const message=document.createElement('small');message.setAttribute('role','status');tools.after(message);
  $('salesLoad').onclick=()=>$('salesFile').click();
  $('salesFile').onchange=async e=>{
   const f=e.target.files[0];e.target.value='';if(!f)return;
   try{
    if(f.size>1000000)throw Error('En fazla 1 MB dosya seç.');
    let input=(await f.text()).replace(/^\uFEFF/,'').trim();
    if(/^(kanal|channel)[;\t]/i.test(input))input=input.split(/\r?\n/).slice(1).join('\n');
    if(input.length>250000)throw Error('250.000 karakter sınırı aşıldı.');
    const count=sales(input).length;
    message.innerHTML='<div class="stack">'+count+' satır okundu. Mevcut satırlar değiştirilsin mi?<div class="tools"><button id="replaceRows">Satırları değiştir</button><button class="alt" id="keepRows">Vazgeç</button></div></div>';
    $('keepRows').onclick=()=>message.replaceChildren();
    $('replaceRows').onclick=()=>{
    $('csv').value=input;$('csv').dispatchEvent(new Event('input',{bubbles:true}));$('mode').textContent='Dosyadan açıldı';message.textContent=count+' satır yüklendi.';};
   }catch(e){message.textContent=e.message+' Mevcut satırlar korundu.'}
  };
  if(!preview)$('salesDownload').onclick=()=>{
   if(!$('summary')){message.textContent='Önce hatalı satırları düzelt.';return}
   saveFile('\ufeff'+$('summary').value.split('\n').map(row=>row.split('\t').map(cell=>'"'+cell.replaceAll('"','""')+'"').join(';')).join('\r\n'),'csv','text/csv;charset=utf-8');
  };
 }


 const changed=()=>{$('mode').textContent='Düzenlenen örnek'};
 page.addEventListener('input',changed);
 page.addEventListener('click',e=>{if(['add','cart','reset'].includes(e.target.id))changed()});
}
function build(id){
 const e=entries.find(x=>x.id===id);if(!e)return '';
 return '<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src data: blob:; style-src \'unsafe-inline\'; script-src \'unsafe-inline\'; connect-src \'none\'; form-action \'none\'; base-uri \'none\'"><title>'+e.name+'</title><style>'+css+'</style></head><body style="--ac:'+e.accent+';--bg:'+e.bg+'"><main><header><b>'+e.sector+'</b><span class="pill" id="mode">Örnek veriler</span></header><h1>'+e.name+'</h1><p>'+e.summary+'</p><div id="work"></div><footer>Oturumluk çalışma · Çıkmadan önce çalışma verilerini JSON olarak sakla.</footer></main><script>('+run.toString()+')('+JSON.stringify(e)+','+calculate.toString()+','+sales.toString()+','+campaignLink.toString()+')<\/script></body></html>';
}

function cover(id){
 const e=entries.find(x=>x.id===id);if(!e)return '';
 const a=e.accent,b=e.bg,ink='#1b2029',m='#65707d',w='#fff';
 const rect=(x,y,l,h,c,r=12)=>'<rect x="'+x+'" y="'+y+'" width="'+l+'" height="'+h+'" rx="'+r+'" fill="'+c+'"/>',
 dot=(x,y,r,c)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'"/>',
 txt=(x,y,t,s=16,c=ink,f=600)=>'<text x="'+x+'" y="'+y+'" fill="'+c+'" font-size="'+s+'" font-weight="'+f+'" font-family="Arial,sans-serif">'+t+'</text>',
 path=(d,c)=>'<path d="'+d+'" fill="'+c+'"/>',
 line=(d,c,th=5)=>'<path d="'+d+'" stroke-linecap="round" fill="none" stroke="'+c+'" stroke-width="'+th+'"/>',
 repeat=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join(''),
 group=(angle,s)=>'<g transform="rotate('+angle+' 320 190)">'+s+'</g>';
 let h='';
 const paper=rect(69,40,502,300,w,20),panel=(title,kpi)=>paper+txt(100,89,title,19,m)+txt(98,151,kpi,51)+rect(438,79,97,42,b,21)+txt(463,106,'Örnek',16,a);
 if(e.key==='margin')h=panel('Sipariş katkısı','64,18 TL')+rect(100,190,440,38,'#edf0ed',9)+rect(100,190,197,38,a,9)+rect(302,190,79,38,'#54b597',9)+rect(386,190,64,38,'#a1d5b9',9)+repeat(3,i=>dot(109+i*145,277,7,[a,'#54b597','#a1d5b9'][i])+txt(125+i*145,283,['Maliyet','Komisyon','Reklam'][i],18));
 if(e.key==='ads')h=rect(66,37,508,306,'#211e38',22)+txt(100,85,'Toplam ROAS',20,'#cfc7ff')+txt(97,149,'3,82×',54,w)+repeat(15,i=>{let t=[43,52,77,65,55,91,72,113,89,104,120,89,147,119,169][i];return rect(100+i*30,305-t,19,t,i===14?'#dbfa83':i%3===0?'#ae95ff':'#7764df',6)})+line('M105 244 L165 206 226 228 287 178 344 202 407 164 465 174 522 100','#e2fb91',4)+dot(522,100,8,w);
 if(e.key==='stock')h=paper+txt(101,91,'Depo 01',25)+txt(415,90,'Stok planı',19,m)+repeat(3,i=>{const y=119+i*70;return rect(99,y,54,54,['#ffdfbd','#c8e2d7','#e9d9ff'][i],10)+rect(116,y+14,20,31,['#b46526','#218064','#9062d6'][i],5)+rect(121,y+8,10,8,ink,2)+txt(172,y+33,['Yağ','Krem','Serum'][i],19)+rect(277,y+22,158,10,'#eaedef',5)+rect(277,y+22,[46,132,88][i],10,[a,'#45a18a','#d6943c'][i],5)+txt(455,y+34,['13 gün','42 gün','24 gün'][i],17)});
 if(e.key==='crm')h=repeat(3,i=>{const x=35+i*193;return rect(x,52,181,276,'#f0f5ff',15)+dot(x+22,83,6,[a,'#ef9f27','#009771'][i])+txt(x+37,89,['Yeni','Teklif','Satış'][i],18)+repeat(i===0?2:1,j=>{const y=105+j*106;return rect(x+9,y,163,95,w,11)+txt(x+22,y+28,['Kuzey','Lale','Deniz','Ada','Vera'][i+j*3],18)+dot(x+146,y+24,8,[b,'#f6ce80','#98ddcb'][i])+txt(x+22,y+65,['12.600','24.000','17.500','8.400','5.600'][i+j*3]+' TL',17,m)})});
 if(e.key==='creative')h=group(-8,rect(95,65,360,242,a,18)+txt(121,130,'Kare',48,w)+txt(122,171,'Kampanyan hazır.',20,'#fdd9eb'))+group(7,rect(255,80,280,232,'#fffaf3',16)+txt(280,135,'Bir damla,',32,a)+txt(280,174,'iki ritüel.',32,a)+rect(280,214,185,10,b)+rect(280,238,139,10,b)+dot(482,269,24,a)+path('M477 257v24l17-12z',w));
 if(e.key==='page')h=rect(111,30,418,320,'#242424',25)+rect(119,38,402,304,'#f8f5e7',18)+rect(136,58,155,263,b,12)+rect(181,133,68,134,'#9c5628',14)+rect(195,97,40,39,ink,6)+rect(181,165,68,68,'#fff9df',1)+txt(194,204,'Mira',19)+txt(317,115,'M I R A',16,a)+txt(316,158,'Bakım yağı',30)+txt(317,196,'30 ml',20,m)+rect(317,240,172,48,a,24)+txt(350,270,'Sepete ekle',18,w);
 if(e.key==='report'||e.key==='saas'){
 const sa=e.key==='saas';
 h=panel(sa?'Aylık gelir':'Net ciro',sa?'78.936 TL':'38.976 TL')+repeat(3,i=>rect(100,196+47*i,440,2,'#edf0f2'))+path('M100 291L100 262 142 225 183 245 234 203 278 232 325 215 370 182 417 196 470 168 539 143V291Z','url(#fade)')+line('M100 262 142 225 183 245 234 203 278 232 325 215 370 182 417 196 470 168 539 143',a)+dot(539,143,8,a);
 if(!sa)h+=rect(320,182,220,110,a,14)+txt(341,218,'Satış kanalları',18,w)+repeat(3,i=>rect(342,234+i*15,[166,119,78][i],8,b));
 }
 if(e.key==='bundle')h=group(-8,rect(94,70,360,230,a,18)+txt(121,136,'SET / 03',25,w)+txt(118,222,'−%15',80,w))+group(9,rect(358,102,190,196,'#fffaf4',15)+txt(384,151,'3 ürün',23)+rect(385,177,127,6,b)+rect(385,193,94,6,b)+txt(379,253,'739,50 TL',30,a));
 if(e.key==='link')h=paper+txt(100,95,'Kampanya URL’si',26)+rect(99,130,436,57,'#eff1ff',10)+txt(119,166,'https://example.com/bakim',22,a)+repeat(3,i=>rect(100+i*146,216,135,44,b,22)+txt(113+i*146,244,['instagram','paid_social','video-a'][i],18,a))+rect(100,283,284,10,'#e5e9ef')+rect(412,276,123,25,a);
 if(e.key==='funnel')h=paper+txt(101,91,'Satış yolculuğu',24)+repeat(4,i=>rect(101+i*34,119+49*i,305-i*68,40,['#efc4df','#d58fbb','#bd5a9b',a][i],9)+txt(435,145+i*49,['24.000','16.200','3.200','1.050'][i],21));
 if(e.key==='test')h=repeat(2,i=>{let x=80+i*245;return rect(x,58,230,268,i?w:'#21351e',18)+txt(x+26,111,i?'B':'A',28,i?ink:b)+txt(x+24,183,i?'%0,29':'%0,30',43,i?ink:w)+repeat(7,j=>rect(x+26+j*26,273-([24,43,39,73,52,66,75][j]-i*7),18,[24,43,39,73,52,66,75][j]-i*7,i?a:b,4))});
 const svg='<svg xmlns="http://www.w3.org/2000/svg" width="640" height="380" viewBox="0 0 640 380"><defs><linearGradient id="fade" x1="0%" y1="0%" x2="0%" y2="100%"><stop stop-color="'+b+'"/><stop offset="1" stop-color="'+b+'" stop-opacity="0"/></linearGradient></defs>'+rect(0,0,640,380,b,0)+'<circle cx="70" cy="0" r="220" fill="#fff" opacity=".14"/><circle cx="630" cy="390" r="230" fill="'+a+'" opacity=".11"/>'+h+'</svg>';
 return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
}
root.GitmappCommerce={entries,cover,build,calculate,sales,campaignLink};
})(window);
