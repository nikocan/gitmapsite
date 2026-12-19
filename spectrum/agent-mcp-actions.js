(function(){
"use strict";
const labels={allowed:"İzin verildi",revoked:"İzin kaldırıldı",cancelled:"Vazgeçildi",started:"İşlem başlatıldı",done:"Tamamlandı",stopped:"Gönderilmedi",unconfirmed:"Sonuç belirsiz"};
const style=`
dialog.oti-tools{padding:0;width:min(460px,94vw);max-height:calc(var(--app-h, 100%) - 42px);overflow:auto;overscroll-behavior:contain;border:1px solid #bdcbe2;border-radius:22px;background:#f7f9fd;color:#142746;box-shadow:0 20px 70px #08153044;font:15px/1.45 system-ui;text-align:left;overflow-wrap:anywhere}
.oti-tools::backdrop{background:#0c1a335e;backdrop-filter:blur(5px)}
.oti-tools *{box-sizing:border-box;min-width:0}
.oti-tools header{position:sticky;top:0;background:#f7f9fd;display:flex;justify-content:space-between;align-items:center;padding:12px 16px;border-bottom:1px solid #d7deea;gap:10px}
.oti-tools article,.oti-tools fieldset,.oti-tools label{display:grid;gap:12px;grid-template-columns:minmax(0,1fr)}
.oti-tools article{padding:18px 18px calc(18px + var(--safe-b,0px))}
.oti-tools fieldset{margin:0;padding:0;border:0}
.oti-tools button,.oti-tools select,.oti-tools textarea,.oti-tools input{font:inherit;min-height:44px;max-width:100%;margin:0;background:white;border:1px solid #bac8df;border-radius:12px;padding:10px;color:#19315c}
.oti-tools button{text-align:center;cursor:pointer;font-weight:600}
.oti-tools button.primary{background:#244dc4;color:white;border-color:#244dc4}
.oti-tools button:disabled{opacity:.6;cursor:wait}
.oti-tools p,.oti-tools h3{margin:0;color:inherit}
.oti-tools label{gap:5px;font-weight:600}
.oti-tools small{color:#435674;font-size:13px}
.oti-tools pre{white-space:pre-wrap;word-break:break-word;background:#e8effc;color:#102342;font:14px/1.5 ui-monospace,monospace;padding:12px;margin:0;border-radius:12px;max-height:260px;overflow:auto}
.oti-tools [role=alert]{color:#9a2020}
`;
function node(tag,text){
  const el=document.createElement(tag);
  if(text!=null)el.textContent=text;
  return el;
}
function button(text,action,primary=false){
  const b=node("button",text);b.type="button";b.onclick=action;
  if(primary)b.className="primary";return b;
}
function field(name,s){
  const label=node("label",name),options=Array.isArray(s.enum)?s.enum:null;
  const choices=options||(s.type==="boolean"?[true,false]:null);
  const input=node(choices?"select":s.type==="object"||s.type==="array"?"textarea":"input");
  if(choices){
    input.add(new Option("Seç",""));
    choices.forEach((v,i)=>input.add(new Option(v===true?"Evet":v===false?"Hayır":String(v),String(i))));
  }else if(s.type==="number"||s.type==="integer"){input.type="number";input.step=s.type==="integer"?"1":"any"}
  else if(input.tagName==="TEXTAREA")input.placeholder=s.type==="array"?"[ ]":"{ }";
  input.autocomplete="off";label.append(input);
  if(s.description)label.append(node("small",String(s.description).slice(0,200)));
  return {label,read(){
    if(input.value==="")return undefined;
    if(choices)return choices[Number(input.value)];
    if(input.type==="number")return Number(input.value);
    if(input.tagName==="TEXTAREA")return JSON.parse(input.value);
    return input.value;
  }};
}
window.GitmappAgentTools=function({api,agent,go,seed="",current}){
  const root=node("dialog");root.className="oti-tools";root.setAttribute("aria-label","Asistan araçları");
  const header=node("header"),body=node("article"),status=node("p");
  status.setAttribute("role","alert");
  const close=button("Kapat",()=>root.close());
  header.append(node("b",agent.name+" · Araçlarım"),close);
  root.append(node("style",style),header,body);document.body.append(root);
  root.onclose=()=>root.remove();
  const path="/api/dot-factory/agents/"+encodeURIComponent(agent.id)+"/mcp";
  let busy=false;
  function alive(){return root.open&&current()}
  function render(...children){status.textContent="";body.replaceChildren(...children,status);root.scrollTop=0}
  async function task(fn){
    if(busy||!alive())return;
    busy=true;status.textContent="";
    const fs=body.querySelector("fieldset");if(fs)fs.disabled=true;
    body.setAttribute("aria-busy","true");
    try{await fn()}catch(e){if(alive())status.textContent=e.message||"Bağlantı kurulamadı."}
    finally{busy=false;if(fs)fs.disabled=false;body.removeAttribute("aria-busy")}
  }
  async function load(){
    render(node("p","Araçlar yükleniyor…"),button("Yenile",()=>task(load)));
    const {tools,history}=await api("GET",path);
    if(!alive())return;
    const list=node("fieldset"),select=node("select"),detail=node("fieldset");
    select.setAttribute("aria-label","Bağlantı ve araç");
    const historyBlock=node("details");historyBlock.append(node("summary","Son işlemler"));
    history.forEach(h=>historyBlock.append(node("p",h.tool+" · "+labels[h.status]+" · "+new Date(h.stamp).toLocaleString("tr-TR"))));
    if(!tools.length){
      render(node("p","Araç bulunamadı. Bağlantılar bölümünde MCP sunucunu ekle ve bağlantıyı test et."),
        button("Bağlantılara git",()=>{root.close();go("baglantilar")},true),button("Yenile",()=>task(load)),historyBlock);return;
    }
    tools.forEach((t,i)=>select.add(new Option((t.granted?"✓ ":"")+t.provider+" / "+t.tool,String(i))));
    const match=tools.findIndex(t=>t.tool===seed);if(match>=0)select.value=String(match);
    list.append(select,detail);
    function draw(){
      status.textContent="";
      const t=tools[Number(select.value)],pair={tool:t.tool,server:t.server};
      const permission=button(t.granted?"Bu asistandan kaldır":"Bu asistana bağla",()=>task(async()=>{
        await api("POST",path+"/permission",{...pair,enabled:!t.granted});
        seed=t.tool; await load();
      }),!t.granted);
      detail.replaceChildren(node("b",t.tool+" · "+t.host),node("small",t.description||"Açıklama yok."),permission);
      if(!t.granted){detail.append(node("p","Bağladıktan sonra her işlemi ayrıca onaylayacaksın."));return}
      const fields=Object.entries(t.schema?.properties||{}).map(([k,v])=>[k,field(k+(t.schema.required?.includes(k)?" *":""),v)]);
      for(const [,f] of fields)detail.append(f.label);
      detail.append(button("İşlemi önizle",()=>task(async()=>{
        const args=Object.create(null);
        for(const [k,f] of fields){
          let value;try{value=f.read()}catch{throw new Error(k+" için geçerli JSON gir.")}
          if(value!==undefined)args[k]=value;
        }
        const p=await api("POST",path+"/preview",{...pair,arguments:args});
        if(!alive())return;
        const controls=node("fieldset");
        async function decide(approve){
          const command={ticket:p.ticket,approve};
          render(node("p",approve?"Servisten yanıt bekleniyor…":"İptal ediliyor…"));
          try{
            const answer=await api("POST",path+"/confirm",command);
            if(!alive())return;
            if(!approve){show();return}
            render(node("b",p.tool+" · "+p.host),node("small","Dış servisten gelen yanıt"),
              node("pre",answer.output||"Tamamlandı."),node("small",answer.truncated?"Yanıt kısaltıldı.":""),
              button("Araçlara dön",()=>task(load)));
          }catch(e){if(alive())render(node("p",approve?"Sonuç doğrulanamadı. Yeniden denemeden önce servisten kontrol et.":"İptal doğrulanamadı."),node("small",e.message),button("Araçlara dön",()=>task(load)))}
        }
        controls.append(button("Vazgeç",()=>task(()=>decide(false))),button("Onayla ve çalıştır",()=>task(()=>decide(true)),true));
        render(node("h3",p.tool),node("b",p.provider+" · "+p.host),node("small","Şu bilgiler bu servise gönderilecek. İşlem veri değiştirebilir. Onay iki dakika geçerli."),
          node("pre",JSON.stringify(p.arguments,null,2)),controls);
      }),true));
    }
    function show(){render(node("small","Yalnızca bu asistan için araç seç. Parola veya API anahtarı girme."),list,historyBlock)}
    select.onchange=draw;draw();show();
  }
  root.showModal();task(load);
  return ()=>{if(root.open)root.close()};
};
})();
