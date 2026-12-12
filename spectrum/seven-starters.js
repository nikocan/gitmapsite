// Standalone, editable demo documents. No model call, credentials or remote checkout.
export function starter(d,photo){
 const safe=value=>String(value).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const data=JSON.stringify({title:d.name,id:d.id,tabs:d.features,metric:d.brief?.metric}).replace(/</g,"\\u003c");
 const color=/^#[0-9a-f]{6}$/i.test(d.accent)?d.accent:"#bbe596";
 return `<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
 <title>${safe(d.name)}</title><style>
 *{box-sizing:border-box}body{margin:0;font:16px/1.45 system-ui;color:#191b19;background:#fafaf8;--accent:${color}}
 button,select{cursor:pointer;border:1px solid #8886;color:inherit;background:transparent;border-radius:28px;padding:10px 16px;font:inherit}button.active,.buy{background:#181818;color:white}
 header,nav,footer,.bar{display:flex;align-items:center;gap:12px;flex-wrap:wrap}header,.bar,section{padding:18px 5%}header,.bar,footer{justify-content:space-between}header b{font:600 28px Georgia}
 h1{font:500 clamp(38px,6vw,82px)/1.03 Georgia;letter-spacing:-.04em;margin:12px 0 28px}h2,h3{margin:10px 0}
 .hero{background:linear-gradient(90deg,#0009,transparent),url('${safe(photo)}') center/cover;color:white;min-height:56vh;display:flex;flex-direction:column;align-items:start;justify-content:center}
 .grid{display:grid;gap:18px;grid-template-columns:repeat(auto-fit,minmax(min(200px,100%),1fr))}
 article{min-width:0;animation:show .32s ease}footer{font-weight:600}footer button{width:42px;height:42px;padding:0}
 .beauty{background:#fff9f3;color:#24160f}.beauty .hero{position:relative;min-height:275px;background:radial-gradient(ellipse at 40% 65%,#ffe8d2,transparent),linear-gradient(105deg,#efb790,#f8dcc9 56%,#d59363);color:inherit;overflow:hidden}
 .beauty h1{width:60%}.beauty .hero .pack{position:absolute;right:4%;top:3%;width:39%;height:95%;background:none}
 .pack{position:relative;isolation:isolate;overflow:hidden;display:grid;place-items:center;aspect-ratio:1.03;border-radius:12px;background:linear-gradient(136deg,#f5d5bd,#fce9db 41%,#d29669)}
 .pack:before{position:absolute;content:"";inset:-40%;background:repeating-linear-gradient(135deg,#723d1e35,transparent 5% 12%);filter:blur(7px);transform:rotate(-20deg);mask-image:linear-gradient(120deg,black,transparent 54%)}
 .bottle{position:relative;display:grid;place-items:center;border-radius:20% 20% 11% 11%;width:30%;height:50%;margin-top:23%;background:linear-gradient(90deg,#241000,#9c3c0a 24%,#e28a38 35%,#652204 65%,#270e01 90%,#9f4018);box-shadow:10px 14px 14px #6522044d}
 .bottle:before,.bottle:after{content:"";position:absolute;bottom:97%;width:70%;height:23%;border-radius:6px;background:linear-gradient(90deg,#100d0b,#585858,#151311 57%,#060606)}
 .bottle:after{bottom:119%;height:35%;width:36%;border-radius:60px 60px 0 0}
 .bottle b{background:#fff1dc;width:100%;padding:18% 0;text-align:center;font:600 clamp(11px,1.6vw,20px) Georgia}
 .cream{width:55%;height:32%;background:linear-gradient(90deg,#e8ba94,#fff6ec,#f5e1cb)}.cream:before,.gel:before{width:97%;background:#f9e9d6}.cream:after,.gel:after{display:none}.gel{background:linear-gradient(90deg,#ac7a50,#f7d4ad,#936238)}
 .dash{background:color-mix(in srgb,var(--accent) 18%,white);min-height:100vh}.dash main{max-width:1150px;margin:auto;padding:3%}
 .dash article,.dash .chart{background:white;padding:20px;border-radius:20px;margin-bottom:12px}
 .dash h1{font:700 clamp(28px,4vw,50px) system-ui}.chart svg{width:100%;max-height:235px}
 .mint .chart{background:#101513;color:white}.run .hero{background-color:#181818;background-blend-mode:normal,multiply}.run h1{font-family:system-ui;font-weight:850;font-style:italic;color:#ff9e56}
 @keyframes show{from{opacity:.45;transform:translateY(5px)}}@media(prefers-reduced-motion:reduce){article{animation:none}}
 @media(max-width:580px){header b{width:100%}button,select{font-size:14px;padding:9px 12px}.beauty .hero{min-height:220px}.beauty .hero .pack{height:160px;top:27px}.beauty h1{font-size:32px}.beauty .grid{grid-template-columns:repeat(2,minmax(0,1fr))}h3{font-size:15px}.bottle b{font-size:10px}}
 </style></head><body><header><b>${safe(d.name)}</b><nav></nav></header><main></main><script>
 const cfg=${data},main=document.querySelector("main"),nav=document.querySelector("nav");
 const escapeText=${safe.toString()};
 const goods=[["Aydınlatıcı Serum",749,"serum","Karma"],["Nemlendirici Krem",549,"cream","Kuru"],["Arındırıcı Jel",399,"gel","Yağlı"]];
 const pack=t=>'<div class="pack"><div class="bottle '+t+'"><b>Lūmera</b></div></div>';
 const button=(label,fn)=>{const b=document.createElement("button");b.textContent=label;b.onclick=fn;return b};
 if(cfg.id==="lumera"){
  document.body.className="beauty";const basket=[0,0,0];
  function shop(){
   main.innerHTML='<section class="hero"><h1>Cildinizle uyumlu bakım</h1>'+pack("serum")+'</section><div class="bar"><h2>Ürünler</h2><select aria-label="Cilt tipi"><option value="">Tüm cilt tipleri</option><option>Kuru</option><option>Yağlı</option><option>Karma</option></select></div><section class="grid"></section>';
   const grid=main.querySelector(".grid"),filter=main.querySelector("select");
   main.querySelector(".hero").append(button("Ürünleri keşfet →",()=>grid.scrollIntoView()));
   function render(){grid.replaceChildren();goods.forEach(([name,price,kind,skin],i)=>{
    if(filter.value&&filter.value!==skin)return;
    const item=document.createElement("article");item.innerHTML=pack(kind)+"<h3>"+name+"</h3><footer>₺"+price+"</footer>";
    const b=button("+",()=>{basket[i]++;sync();b.textContent="✓"});b.setAttribute("aria-label",name+" sepete ekle");item.querySelector("footer").append(b);grid.append(item);
   })}filter.onchange=render;render();
  }
  const cart=button("Sepet",showCart),sync=()=>cart.textContent="Sepet · "+basket.reduce((a,b)=>a+b,0);
  function showCart(){const wrap=document.createElement("section");main.replaceChildren(wrap);let total=0;
   basket.forEach((count,i)=>{if(!count)return;const row=document.createElement("div");row.className="bar";row.textContent=goods[i][0]+" × "+count;
   row.append(button("Azalt",()=>{basket[i]--;sync();showCart()}),button("Artır",()=>{basket[i]++;sync();showCart()}));wrap.append(row);total+=goods[i][1]*count});
   const sum=document.createElement("h2");sum.textContent=total?"Toplam ₺"+total:"Sepet boş";wrap.append(sum,button("Ürünlere dön",shop));
   if(total)wrap.append(button("Siparişi incele",()=>{sum.textContent="Örnek sipariş · ₺"+total+" · Ödeme alınmaz."}));
  }
  nav.append(button("Cilt bakımı",shop),cart);sync();shop();
 }else{
  const dashboard=cfg.id==="mint"||cfg.id==="orbit"||!!cfg.metric;
  document.body.className=(dashboard?"dash ":"")+cfg.id;
  const headings={forma:"Akdeniz’de çağdaş yaşam.",rota:"Doğayla yeniden buluş.",run:"Daha hızlı. Daha güçlü."};
  const lists={forma:["Taş Ev · Kaş","Avlu · Urla","Teras · Bodrum"],rota:["Kaçkarlar","Kapadokya","Likya Yolu"],run:["Tempo · 5 km","Dayanıklılık · 10 km","Esneme · 15 dk"]};
  function show(i){
   const title=escapeText(cfg.tabs[i]),cards=lists[cfg.id]||cfg.tabs;
   [...nav.children].forEach((b,n)=>b.classList.toggle("active",n===i));
   main.innerHTML=dashboard?'<div class="chart"><small>'+title+'</small><h1>'+escapeText(cfg.metric||["₺285.640","₺34.880","₺18.420"][i])+'</h1><svg viewBox="0 0 600 140"><path d="M0 128L43 90 112 103 187 55 236 72 300 44 350 61 478 22 539 45 600 10" stroke="var(--accent)" stroke-width="5" fill="none"/></svg></div>':'<section class="hero"><small>'+title+'</small><h1>'+escapeText(i?title:headings[cfg.id])+'</h1></section>';
   const grid=document.createElement("section");grid.className="grid";main.append(grid);
   if(!dashboard)main.querySelector(".hero").append(button("İncele ↓",()=>grid.scrollIntoView()));
   cards.forEach((name,n)=>{const a=document.createElement("article");a.innerHTML="<small>0"+(n+1)+"</small><h3>"+escapeText(name)+"</h3>";const save=button("Kaydet",()=>{save.textContent=save.textContent==="Kaydet"?"Kaydedildi ✓":"Kaydet"});a.append(save);grid.append(a)});
  }
  cfg.tabs.forEach((label,i)=>nav.append(button(label,()=>show(i))));show(0);
 }
 <\/script></body></html>`;
}
