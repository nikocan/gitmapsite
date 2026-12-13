// Original offline examples. Every generated document owns its state and starts clean.
(function () {
  'use strict';
  const entries = [
    ['atelier','Forma Atelier','E-ticaret','Web','#bc450e','shop','Kanvas çantanın rengini seç, adedini belirle ve sepeti düzenle.',['Renk seçimi','Ürün adedi','Sepet']],
    ['kasa','Frekans','Dijital satış','Web','#945cff','digital','Ses paketini dinle, lisansları karşılaştır ve seçim özetini gör.',['Ses önizleme','Lisans','Sipariş özeti']],
    ['mahalle','Semt','Sosyal medya','Mobil','#0b7563','social','Mahallendeki etkinlikleri keşfet, kaydet ve katılacağın buluşmaları seç.',['Etkinlik akışı','Kaydedilenler','Katılım']],
    ['uyum','Birlikte','Arkadaşlık','Mobil','#c22d56','dating','Ortak ilgi alanlarını keşfet ve örnek bir tanışma kartı oluştur.',['Kurgusal profiller','Ortak ilgiler','Tanışma kartı']],
    ['kiyi','Kıyı Evleri','Otel rezervasyonu','Mobil','#14648b','hotel','Odanı seç, gece sayısını değiştir ve tüm konaklama tutarını gör.',['Oda karşılaştırma','Gece sayısı','Rezervasyon özeti']],
    ['metre','Ada Metre','Gayrimenkul','Panel','#3145c9','property','Haritadaki konutları incele ve iki ilanın metrekare fiyatını karşılaştır.',['Etkileşimli harita','İlan detayı','Emsal karşılaştırma']],
    ['kivilcim','Kıvılcım','Bulmaca','Oyun','#72f6c6','game','Komşu ışıkları birlikte çevirerek bütün yıldızları yak.',['Mantık oyunu','Hamle sayacı','Üç bölüm']]
  ].map(([key,name,sector,type,accent,visual,summary,features]) =>
    Object.freeze({id:'demo-'+key,name,sector,type,accent,visual,summary,features:Object.freeze(features)}));
  const find = id => entries.find(entry => entry.id === id);
  const times = (n, fn) => Array.from({length:n},(_,i) => fn(i)).join('');
  const rect = (x,y,w,h,c,r=0) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}" rx="${r}"/>`;
  const circle = (x,y,r,c) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
  const path = (d,c) => `<path d="${d}" fill="${c}"/>`;
  const title = (x,y,t,size,c,weight=700) => `<text x="${x}" y="${y}" fill="${c}" font-family="DejaVu Sans, sans-serif" font-weight="${weight}" font-size="${size}">${t}</text>`;
  const layer = (x,y,s,body,a=0) => `<g transform="translate(${x} ${y}) rotate(${a}) scale(${s})">${body}</g>`;
  const grad = (id,a,b) => `<defs><linearGradient id="${id}" x2="1" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs>`;
  const svg = (body,w=400,h=300) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`;
  const uri = body => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(body).replace(/'/g,'%27');
  const star = (x,y,s,c) => layer(x,y,s,path('M0 -20 Q2 -2 17 0 Q2 2 0 20 Q-2 2 -17 0 Q-2 -2 0 -20',c));
  // 400 x 300 editorial illustrations double as the artwork inside each app.
  function artwork(kind,i=0) {
    if (kind==='shop') {
      const id='cloth'+i;
      return grad(id,['#ff6515','#62977a','#6962b9'][i],['#a33102','#0b483e','#292050'][i]) +
        rect(0,0,400,300,'#ede8dc') + '<ellipse cx="207" cy="255" rx="144" ry="11" fill="#d2c5b1"/>' +
        layer(3,5,1,`<path d="M157 119 Q166 12 210 24 Q245 26 250 119 M131 116 Q144 28 186 30 Q220 28 226 115" stroke="#24261d" stroke-width="15" fill="none"/>`+
        path('M88 91 L308 91 L335 241 L277 253 L65 237 Z','url(#'+id+')')+path('M308 91 L335 241 L277 253 Z','#21180b4a')+
        path('M109 90 L124 90 L110 241 L94 239 Z M242 90 L257 90 L249 251 L233 249 Z','#22251e')+
        layer(137,146,1,rect(0,0,78,37,'#fffbe5',2)+title(7,19,'forma.',18,'#191c13')+title(8,30,'ATELIER  •  01',7,'#191c13'),3),-2);
    }
    if (kind==='digital') return grad('v','#ff9b5d','#f559ba')+rect(0,0,400,300,'#221a36')+
      circle(200,150,130,'url(#v)')+times(18,n=>`<ellipse cx="200" cy="150" rx="138" ry="45" transform="rotate(${n*10} 200 150)" fill="none" stroke="#271b3b" stroke-width="3"/>`)+
      circle(200,150,35,'#1d152c')+circle(200,150,10,'#cfef87')+title(20,36,'F.01',20,'#fff')+title(295,281,'24 / WAV',15,'#fff');
    if (kind==='social') return rect(0,0,400,300,['#ffa56c','#84b7fd','#d7c9f8'][i])+
      circle(284,90,62,'#ffec99')+path('M0 210L83 98L145 174L234 70L365 201L400 114V300H0Z',['#da614b','#7287c4','#a385be'][i])+
      path('M0 176Q126 117 215 193T400 148V300H0Z','#134243')+path('M106 300Q300 250 204 220T215 190Q130 204 177 228T14 300Z','#fbdbad')+
      times(23,n=>layer(223+((n*53)%177),186+((n*31)%120),.3+(n%4)*.25,path('M0 -56L-16 0H16Z',n%2?'#4d9f78':'#75bb78')));
    if (kind==='dating') {
      const skin=['#b96442','#e9a270','#914529'][i];
      return rect(0,0,400,300,['#ffc4a8','#b8cae6','#fadb89'][i])+circle(206,162,129,'#fff6e3')+
        (i===1?circle(201,92,77,'#322137'):times(12,n=>circle(201+Math.sin(n*.52)*69,132+Math.cos(n*.52)*68,40,i?'#563632':'#321933')))+
        path('M65 300Q85 218 187 213H214Q314 219 335 300Z',['#ef474e','#195e7b','#673584'][i])+
        rect(172,164,57,80,skin,25)+rect(145,72,112,141,skin,55)+path('M141 115Q130 36 202 43Q263 43 262 108Q224 102 202 69Q182 109 141 115Z',i===2?'#563632':'#321933')+
        circle(177,136,5,'#231724')+circle(224,136,5,'#231724')+path('M180 166Q200 175 222 166Q201 200 180 166Z','#fff')+
        star(63,63,1.4,'#fff')+star(342,182,1,'#fff');
    }
    if (kind==='hotel') return grad('sea','#96ece8','#1971a6')+rect(0,0,400,300,i?'#ffc38b':'#afe1f2')+
      circle(302,80,44,'#fff8cb')+path('M109 160Q154 92 216 110L280 142L400 90V177Z','#508798')+
      rect(0,155,400,145,'url(#sea)')+times(13,n=>rect(177+(n*31)%179,161+n*9,12+(n*18)%60,2,'#cdf2ed',1))+
      path('M0 0H198V300H0ZM34 264H164V103A65 65 0 0 0 34 103Z M198 0H400V21H198Z','#fff6de')+
      path('M0 216L202 237L400 287V300H0Z','#e4b686')+path('M0 216L152 226L86 300H0Z','#be8759')+
      path('M64 231L188 243L172 265L49 250Z M92 267L226 280L212 298L77 289Z','#fff7e6')+
      path('M212 238L214 131H218L216 238Z','#815536')+path('M167 145L216 120L265 145Z','#dc6336')+path('M197 145L216 120L234 145Z','#fafae8');
    if (kind==='property') return rect(0,0,400,300,'#e4ebde')+
      path('M0 0H135L90 130L0 101Z M254 54L400 7V160Z M49 227L129 174L184 248L70 300Z','#bad8bb')+
      path('M330 0Q231 72 272 165T200 300H400V0Z','#99ccea')+
      '<g stroke="#fff" fill="none">'+times(7,n=>`<path d="M${-120+n*65} 0l136 300 M0 ${n*56+24}l274 -100" stroke-width="${n%3===2?9:4}"/>`)+'</g>'+
      title(22,34,'KAVAK',10,'#456355')+title(163,162,'BAHÇE',10,'#456355')+title(315,229,'KOY',10,'#1f597c');
    return (i?'':grad('sky','#2d2458','#141832')+rect(0,0,400,300,'url(#sky)'))+times(40,n=>star((n*73)%400,(n*59)%300,.09+(n%5)/15,'#dabaff'))+
      times(9,n=>layer(83+(n%3)*80,35+Math.floor(n/3)*80,1,rect(0,0,71,71,n%3===0||n===4?'#97fad1':'#504787',16)+star(35,35,1.32,n%3===0||n===4?'#185647':'#ccb5f5')));
  }
  function cover(id) {
    const data = find(id);
    if (!data) return '';
    const v=data.visual, art=artwork(v), white='#fff', ink='#141622';
    const bg=c=>rect(0,0,800,600,c);
    const pill=(x,y,w,c,t,f)=>rect(x,y,w,46,c,23)+title(x+18,y+30,t,18,f);
    const phone=(x,y,a,content,color=white) => layer(x,y,1,rect(4,14,288,527,'#100d2522',40)+rect(-6,-6,292,532,ink,40)+rect(0,0,280,520,color,35)+rect(102,10,76,12,ink,6)+content,a);
    let body='';
    if(v==='shop') body=bg('#ede8dc')+title(42,88,'forma.',68,ink)+title(590,66,'ATELIER   /   01',18,ink)+
      layer(253,102,1.34,art,-3)+title(42,246,'Kanvas',56,ink)+title(42,306,'No. 01',56,ink)+title(44,354,'1.290 TL',25,ink)+pill(42,420,174,ink,'Sepete ekle   +',white)+
      times(3,i=>circle(64+i*50,535,17,['#ef621b','#246449','#403863'][i]));
    if(v==='digital') body=bg('#130f25')+title(48,93,'Frekans',76,white)+pill(592,48,158,'#d6fc87','SES PAKETİ',ink)+
      layer(362,160,1.05,art,5)+title(49,245,'Gece dalgaları',36,'#f69eae')+
      times(41,n=>rect(52+n*7,342-((n*61)%43),4,8+2*((n*61)%43),n<15?'#d6fc87':'#795987',2))+
      pill(49,438,183,'#d6fc87','▶   Ön dinleme',ink)+title(50,539,'01   /   STÜDYO SERİSİ',15,'#dabbee');
    if(v==='social') body=bg('#bcebd0')+title(44,145,'Semt.',94,'#123d34')+title(50,215,'Bugün',42,'#123d34')+title(50,262,'mahallede',42,'#123d34')+
      layer(47,340,.68,artwork(v,1)+rect(0,300,400,61,white)+title(16,340,'Bisiklet turu   •   18.00',25,ink),-6)+
      phone(391,8,8,title(25,78,'Yakınında',32,ink)+layer(15,106,.625,art)+title(18,337,'Gün batımı',29,ink)+title(18,367,'Bugün  /  17.30',18,ink)+pill(19,415,241,'#153f32','Buluşmaya katıl   +',white));
    if(v==='dating') body=bg('#f8c0d0')+circle(714,49,183,'#f49886')+circle(87,602,199,'#f6de8d')+
      phone(41,90,-8,title(23,78,'Birlikte',35,'#af2045')+layer(15,110,.625,art)+title(18,347,'Duru, 29',30,ink)+title(18,386,'Fotoğraf · Caz',19,ink)+pill(19,425,234,'#c1264d','Tanışma kartı',white))+
      phone(460,17,9,title(23,78,'Keşfet',35,ink)+layer(15,110,.625,artwork(v,1))+title(18,347,'Ege, 31',30,ink)+title(18,386,'Tasarım · Sinema',19,ink)+pill(19,425,234,ink,'Ortak ilgiler',white))+
      star(402,133,2.6,'#b51742')+star(385,437,1.5,'#fff');
    if(v==='hotel') body=bg('#0d4458')+layer(0,0,2,art)+
      phone(65,39,0,title(21,81,'Kıyı Evleri',34,'#0c4051')+layer(12,105,.64,artwork(v,1))+title(20,342,'Teras süit',28,ink)+title(20,378,'2 kişilik  /  Deniz',18,ink)+pill(16,422,248,'#0c4051','Odayı seç       →',white),'#fffdf3');
    if(v==='property') body=bg('#e6e8ff')+title(40,85,'Ada Metre',54,'#202553')+pill(571,43,194,'#3046c9','Karşılaştır   ↗',white)+
      layer(37,131,1.39,svg(art)+pill(37,58,109,ink,'3,6 Mn',white)+pill(148,174,110,'#3046c9','4,2 Mn',white))+
      layer(506,169,1,rect(5,11,255,350,'#00000020',24)+rect(0,0,255,350,white,24)+title(21,50,'Bahçe',31,ink)+title(21,96,'2+1    /    84 m²',20,ink)+
        times(7,n=>rect(22+n*30,230-(n*23)%90,21,24+(n*23)%90,n===6?'#2538bc':'#d0d8fd',4))+title(21,305,'50.000 TL/m²',26,'#2538bc'));
    if(v==='game') body=bg('#211838')+layer(0,0,2,grad('outer','#2d2458','#141832')+rect(0,0,400,300,'url(#outer)'))+layer(44,75,1.78,artwork(v,1))+rect(0,0,800,94,'#211838')+title(33,64,'Kıvılcım',52,'#a2f8dc')+pill(548,24,211,'#a2f8dc','BÖLÜM     01 / 03',ink);
    return uri(svg(body,800,600));
  }
  const base = `*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.45 system-ui,sans-serif}main{max-width:980px;margin:auto;padding:clamp(14px,4vw,44px)}header,.row,.actions{display:flex;gap:10px;align-items:center;flex-wrap:wrap}header,.row{justify-content:space-between}header{margin-bottom:22px;font-weight:800;font-size:1.3rem;letter-spacing:-.04em}small,.eyebrow{font-size:.75rem;font-weight:650;letter-spacing:.05em}h1,h2,p{line-height:1.2;margin:12px 0}h1{font-size:clamp(2rem,6vw,4rem);letter-spacing:-.05em}h2{font-size:1.45rem}p{line-height:1.5}button{font:inherit;font-weight:650;cursor:pointer;min-height:44px;min-width:44px;background:transparent;color:inherit;border:1px solid currentColor;border-radius:99px;padding:9px 16px}button:focus-visible{outline:3px solid currentColor;outline-offset:3px}button[aria-pressed=true],.cta{background:var(--hot);border-color:var(--hot);color:var(--on,#fff)}button:disabled{opacity:.5;cursor:default}img{display:block;width:100%;height:auto}output{display:block;margin:18px 0;font-weight:650}output:empty,[hidden]{display:none!important}article{min-width:0}hr{border:0;border-top:1px solid currentColor;opacity:.22;margin:20px 0}footer{margin-top:22px;font-size:12px;text-align:center} @media(max-width:400px){button{padding:8px 12px}.actions{gap:6px}}`;
  // No network, storage or parent-frame access. All copy and images come from this module.
  function build(id) {
    const entry=find(id);
    if (!entry) return '';
    const kind=entry.visual;
    const img=(i=0,alt='')=>`<img src="${uri(svg(artwork(kind,i)))}" alt="${alt}">`;
    const button=(key,label,cls='')=>`<button type="button" id="${key}" class="${cls}">${label}</button>`;
    const options=labels=>'<div class="actions">'+labels.map((t,i)=>button('pick'+i,t)).join('')+'</div>';
    const result='<output id="result" aria-live="polite"></output>';
    const top=(title,tag)=>`<header>${title}<small>${tag}</small></header>`;
    let css='', body='', script='';
    if(kind==='shop'){
      css=`body{--bg:#ede8dc;--ink:#24241f;--hot:#26261f}header{font-size:2rem}.layout{display:grid;grid-template-columns:1.35fr 1fr;align-items:center}h1{font-family:Georgia,serif;font-weight:400}.price{font-size:1.5rem}.cta{flex-grow:1}button{border-radius:6px}@media(max-width:620px){.layout{display:block}.product{max-width:360px;margin:auto}}`;
      body=top('forma.','ATELIER / 01')+`<div class="layout"><div class="product">${times(3,i=>img(i,'Kanvas çanta'))}</div><article><small>GÜNLÜK SERİ</small><h1>Kanvas<br>No. 01</h1><p class="price">1.290 TL</p>${options(['Kiremit','Orman','Erik'])}<hr><div class="actions">${button('less','−')}<b id="qty">1</b>${button('more','+')}${button('add','Sepete ekle','cta')}</div>${result}${button('clear','Sepeti boşalt')}</article></div>`;
      script=`const colors=['Kiremit','Orman','Erik'], bag=[0,0,0];let n=1,color=0;
        choices(3,i=>{color=i;images(i)});function count(x){n=Math.min(9,Math.max(1,n+x));text('qty',n);$('less').disabled=n===1;$('more').disabled=n===9}
        function update(){let sum=bag.reduce((a,b)=>a+b,0);$('clear').hidden=!sum;text('result',sum?'Sepet: '+bag.map((q,i)=>q?colors[i]+' × '+q:'').filter(Boolean).join(' · ')+' / '+tl(sum*1290):'Sepet boş.')}
        on('more',()=>count(1));on('less',()=>count(-1));on('add',()=>{bag[color]+=n;update()});on('clear',()=>{bag.fill(0);update()});count(0);update();`;
    }
    if(kind==='digital'){
      css=`body{--bg:#130f25;--ink:#f7f3ff;--hot:#d6fc87;--on:#17112e}.record{display:grid;grid-template-columns:1fr 1fr;gap:24px;align-items:center}img{border-radius:18px}.wave{height:54px;display:flex;gap:2px;align-items:center;margin:14px 0}.wave i{background:#9c84c1;border-radius:4px;flex:1}.wave i.active{background:var(--hot)}h1{color:#ffc7ce}header{color:var(--hot)}@media(max-width:630px){.record{display:block}img{max-width:300px;margin:0 auto 20px}}`;
      body=top('Frekans /','SES BANKASI')+`<div class="record"><div>${img(0,'Gece dalgaları albüm kapağı')}<div class="wave" aria-hidden="true">${times(48,n=>`<i style="height:${10+(n*11)%43}px"></i>`)}</div>${button('play','▶ Örneği dinle')}<p role="status" id="sound"></p></div><article><small>01 / 24 SES • WAV</small><h1>Gece dalgaları</h1>${options(['Kişisel','Ticari'])}<p id="license"></p><h2 id="cost"></h2>${button('summary','Seçimi incele','cta')}${result}</article></div>`;
      script=`let tier;choices(2,i=>{tier=i;text('license',i?'Bir marka için ticari projeler':'Yalnız kişisel çalışmalar');text('cost',tl(i?890:290));text('result','')});
        on('summary',()=>text('result','24 ses · '+(tier?'Ticari':'Kişisel')+' lisans · '+$('cost').textContent+' · Ödeme alınmaz.'));
        let audio,timer;function stop(){clearInterval(timer);if(audio){audio.close();audio=null}text('play','▶ Örneği dinle');document.querySelectorAll('i').forEach(b=>b.classList.remove('active'))}
        on('play',async()=>{if(audio){stop();return}try{const ctx=new (window.AudioContext||window.webkitAudioContext)();audio=ctx;await ctx.resume();if(audio!==ctx)return;
        text('sound','');text('play','■ Durdur');const t=ctx.currentTime;[220,330,392,523,440,392,330,294].forEach((hz,n)=>{const o=ctx.createOscillator(),g=ctx.createGain(),s=t+n*.3;o.frequency.value=hz;g.gain.setValueAtTime(0,s);g.gain.linearRampToValueAtTime(.09,s+.025);g.gain.exponentialRampToValueAtTime(.0001,s+.45);o.connect(g);g.connect(ctx.destination);o.start(s);o.stop(s+.45)});
        const bars=document.querySelectorAll('i');timer=setInterval(()=>{const tick=(ctx.currentTime-t)*18;bars.forEach((b,i)=>b.classList.toggle('active',i<tick));if(tick>=48)stop()},55)
        }catch{stop();text('sound','Bu tarayıcı ses önizlemesini desteklemiyor.')}});window.addEventListener('pagehide',stop);`;
    }
    if(kind==='social'){
      css=`body{--bg:#f1f5ef;--ink:#18332f;--hot:#115849}main{max-width:680px}header{font-size:2rem}article{background:white;padding:14px;border-radius:22px;margin:20px 0}img{border-radius:14px;aspect-ratio:1.9;object-fit:cover}h2{font-size:1.65rem}article small{display:block;margin:16px 0 6px}`;
      body=top('Semt.','MAHALLE AKIŞI')+options(['Yakınında','Kaydedilenler'])+result+
        ['Gün batımı yürüyüşü','Sahilde bisiklet','Doğa çizimi'].map((name,i)=>`<article id="event${i}">${img(i)}<small>${['BUGÜN · 17.30','YARIN · 09.00','PAZAR · 12.30'][i]}</small><h2>${name}</h2><p id="people${i}"></p><div class="actions">${button('join'+i,'Katıl')}${button('save'+i,'Kaydet')}</div></article>`).join('');
      script=`const saved=new Set(),going=new Set(),ids=[0,1,2];let filter;
        function render(){text('result',filter&&!saved.size?'Listende henüz bir etkinlik yok.':'');for(const i of ids){$('event'+i).hidden=filter&&!saved.has(i);const j=going.has(i),s=saved.has(i);text('people'+i,([14,7,11][i]+Number(j))+' katılımcı');text('join'+i,j?'Katılıyorsun ✓':'Katıl');text('save'+i,s?'Kaydedildi ✓':'Kaydet');press('join'+i,j);press('save'+i,s)}}
        choices(2,i=>{filter=i;render()});for(const i of ids){for(const [key,set] of [['join',going],['save',saved]])on(key+i,()=>{if(set.has(i))set.delete(i);else set.add(i);render()})}`;
    }
    if(kind==='dating'){
      css=`body{--bg:#ffe8dd;--ink:#491b35;--hot:#b01d4c}main{max-width:520px}header{font-family:Georgia,serif;font-size:2rem}header small{font-family:system-ui}article{border-radius:28px;overflow:hidden;background:#fffaf6;box-shadow:0 20px 65px #88123c16}section{padding:18px 24px}h1{font:600 2.2rem Georgia,serif}#interests{color:#ac204b}.cta{flex:1}#result{padding:14px;background:#fce4eb;border-radius:12px}`;
      body=top('Birlikte','18+  /  KURGU')+`<article>${times(3,i=>img(i,'Çizim profil'))}<section><small id="index"></small><h1 id="name"></h1><strong id="interests"></strong><p id="bio"></p><div class="actions">${button('next','Sıradaki')}${button('hello','Tanışma kartı','cta')}</div>${result}</section></article>`;
      script=`const profiles=[['Duru, 29','Fotoğraf · Caz','Hafta sonu eski sokaklarda ışığın peşindeyim.','Son çektiğin karede ne vardı?'],['Ege, 31','Tasarım · Sinema','Her ay küçük bir film gecesi düzenliyorum.','Hangi filmi yeniden izlemek istersin?'],['Ada, 28','Seramik · Kahve','Kahve fincanlarımı kendim yapıyorum.','Seramiğe nasıl başladın?']];let i=0;function show(){images(i);text('index','KURGUSAL PROFİL 0'+(i+1)+' / 03');['name','interests','bio'].forEach((key,n)=>text(key,profiles[i][n]));text('result','')}
        on('next',()=>{i=(i+1)%3;show()});on('hello',()=>text('result','Sohbete şöyle başla: “'+profiles[i][3]+'” • Mesaj gönderilmedi.'));show();`;
    }
    if(kind==='hotel'){
      css=`body{--bg:#fffdf3;--ink:#123d4e;--hot:#123d4e}main{max-width:580px}header,h1{font-family:Georgia,serif;font-weight:400;font-size:2.3rem}header small{font-family:system-ui}img{border-radius:130px 130px 8px 8px;max-height:310px;object-fit:cover;margin-bottom:16px}.cta{width:100%;margin-top:18px;border-radius:8px}strong{font-size:1.4rem}`;
      body=top('Kıyı Evleri','2 MİSAFİR')+`<article>${times(2,i=>img(i,'Sahil manzarası'))}${options(['Avlu odası','Teras süit'])}<h1 id="room"></h1><p id="rate"></p><div class="row"><b>Konaklama</b><div class="actions">${button('less','−')}<span id="nights"></span>${button('more','+')}</div></div><hr><div class="row"><span>Toplam</span><strong id="cost"></strong></div>${button('review','Rezervasyon özeti','cta')}${result}</article>`;
      script=`let room=0,n=2;const rooms=['Avlu odası','Teras süit'],rates=[2600,3900];
        function update(){images(room);text('room',rooms[room]);text('rate',tl(rates[room])+' / gece · Kahvaltı dahil');text('nights',n+' gece');text('cost',tl(rates[room]*n));text('result','');$('less').disabled=n<=1;$('more').disabled=n>=14}
        choices(2,i=>{room=i;update()});on('less',()=>{if(n>1)n--;update()});on('more',()=>{if(n<14)n++;update()});on('review',()=>text('result',rooms[room]+' · 2 misafir · '+n+' gece · '+tl(rates[room]*n)+' · Gerçek rezervasyon yapılmadı.'));`;
    }
    if(kind==='property'){
      css=`body{--bg:#eff1f7;--ink:#182042;--hot:#3145c9}main{max-width:1250px}.layout{display:grid;grid-template-columns:1.7fr 1fr;gap:18px}section{position:relative;align-self:start}img,article{border-radius:20px}article{background:white;padding:18px}section button{position:absolute;transform:translate(-50%,-50%);font-size:.86rem;background:white;border:0;box-shadow:0 3px 15px #2224}#pick0{top:32%;left:22%}#pick1{top:62%;left:57%}#pick2{top:19%;left:69%}h1{font-size:2.25rem}b{font-size:1.35rem}.cta{border-radius:12px} @media(max-width:720px){.layout{grid-template-columns:1fr}} `;
      body=top('Ada Metre','ÖRNEK HARİTA')+`<div class="layout"><section>${img(0,'Kurgusal mahalleler')}${options(['3,6 Mn','4,2 Mn','6 Mn'])}</section><article><small>SEÇİLİ KONUT</small><h1 id="home"></h1><p id="details"></p><b id="price"></b><p id="unit"></p><hr>${button('compare','Karşılaştırmaya al','cta')}${result}</article></div>`;
      script=`const data=[['Kavak','2+1',80,3600000],['Bahçe','2+1',84,4200000],['Koy','3+1',100,6000000]];let selected=0,pin=null;
        const unit=i=>data[i][3]/data[i][2];
        function draw(i){selected=i;const [area,rooms,m,price]=data[i];text('home',area);text('details',rooms+' · '+m+' m²');text('price',tl(price));text('unit',tl(unit(i))+' / m²');text('compare',pin===null?'Karşılaştırmaya al':'Karşılaştırmayı bitir');text('result',pin===null?'':pin===i?'Haritada başka bir fiyat seç.':data[pin][0]+' ile fark: '+tl(Math.abs(unit(i)-unit(pin)))+' / m² '+(unit(i)>unit(pin)?'daha yüksek.':'daha düşük.'))}
        choices(3,draw);on('compare',()=>{pin=pin===null?selected:null;draw(selected)});`;
    }
    if(kind==='game'){
      css=`body{--bg:#13132c;--ink:#f5eeff;--hot:#99fdd9;--on:#231842;background:radial-gradient(ellipse at 50% 35%,#353261,#13132c 80%);min-height:100vh}main{max-width:510px}header{color:#99fdd9;font-size:2rem}.board{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;max-width:375px;margin:18px auto}.board button{aspect-ratio:1;display:grid;place-items:center;border-radius:20%;background:#48407d;border:0;font-size:clamp(1.5rem,9vw,3rem);color:#bdace8}.board button[aria-pressed=true]{background:#99fdd9;box-shadow:0 0 24px #85fcdd33;color:#1e2847}.board button:disabled{opacity:1}.board button:focus-visible{outline-color:white}#result{color:#99fdd9}`;
      body=top('Kıvılcım','BULMACA')+`<div class="row"><b id="level"></b><span id="moves"></span></div><p>Bir yıldıza dokununca kendisi ve dört yöndeki komşuları değişir. Hepsini yak!</p><div class="board">${times(9,i=>button('cell'+i,'✦'))}</div>${result}<div class="actions">${button('restart','Tekrar dene')}${button('hint','İpucu')}${button('next','Sonraki bölüm','cta')}</div>`;
      script=`const levels=[[4],[0,5,7],[1,2,3,6,8]];let board,moves,level=0,parity;
        function flip(i){for(let n=0;n<9;n++)if(Math.abs(i%3-n%3)+Math.abs(Math.floor(i/3)-Math.floor(n/3))<=1)board[n]=!board[n]}
        function draw(){const win=board.every(Boolean);board.forEach((lit,i)=>{const k='cell'+i;press(k,lit);$(k).disabled=win;$(k).setAttribute('aria-label',(i+1)+'. yıldız, '+(lit?'açık':'kapalı'));text(k,lit?'✦':'✧')});text('moves',moves+' hamle');text('level','Bölüm '+(level+1)+' / 3');text('result',win?(level===2?'Tebrikler! Üç bölümü de tamamladın.':'Tüm yıldızları yaktın!'):'');$('next').hidden=!win;$('hint').hidden=win;text('next',level===2?'Başa dön':'Sonraki bölüm')}
        function start(){board=Array(9).fill(true);moves=0;parity=new Set(levels[level]);parity.forEach(flip);draw()}
        for(let i=0;i<9;i++)on('cell'+i,()=>{if(board.every(Boolean))return;flip(i);if(parity.has(i))parity.delete(i);else parity.add(i);moves++;draw()});on('restart',start);on('hint',()=>text('result','Soldan sağa, yukarıdan aşağıya say: '+([...parity][0]+1)+'. yıldıza dokun.'));on('next',()=>{level=(level+1)%3;start()});start();`;
    }
    return `<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${entry.name}</title><style>${base}${css}</style></head><body><main>${body}<footer>Etkileşimli demo · Örnek veriler</footer></main><script>
    (function(){'use strict';
      const $=key=>document.getElementById(key),text=(key,val)=>{$(key).textContent=val},on=(key,fn)=>$(key).addEventListener('click',fn);
      const tl=n=>n.toLocaleString('tr-TR')+' TL',press=(key,val)=>$(key).setAttribute('aria-pressed',String(!!val));
      function images(index){document.querySelectorAll('img').forEach((el,i)=>{el.hidden=i!==index})}
      function choices(size,select){function pick(i){for(let j=0;j<size;j++)press('pick'+j,i===j);select(i)}for(let i=0;i<size;i++)on('pick'+i,()=>pick(i));pick(0)}
      ${script}
    })();
    <\/script></body></html>`;
  }
  window.GitmappDiscoveryDemos=Object.freeze({entries:Object.freeze(entries),build,cover});
})();
