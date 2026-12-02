/* QA-only local design replies. This file is never loaded by the production app. */
(function(){
 "use strict";
 const qa=window.GM_WORKSPACE_QA;
 if(!qa||qa.version!=="6.28.4")throw new Error("Cursor QA requires the isolated workspace fixture");
 qa.project.html=qa.project.html.replace("</head>","<style>h1,h2{transition:color 250ms ease,font-size 250ms ease}</style></head>");
 const baseFetch=window.fetch.bind(window),params=new URLSearchParams(location.search);
 const design=qa.design={hold:params.get("designHold")==="1",fail:false,pending:[],completed:[]};
 const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json"}});
 const release=(failure=false)=>{design.fail=false;for(const item of design.pending.splice(0))item.finish(failure)};
 window.fetch=async(input,options={})=>{
   const url=new URL(typeof input==="string"?input:input.url,location.href),method=options.method||input.method||"GET";
   if(url.pathname!=="/api/ai/design"||method!=="POST")return baseFetch(input,options);
   const body=JSON.parse(options.body||"{}");qa.requests.push({path:url.pathname,method,tag:body.tag,label:body.label});
   return new Promise(resolve=>{
     const item={finish(failure){
       design.pending=design.pending.filter(entry=>entry!==item);
       const fail=failure||design.fail||/\bhata\b/i.test(body.prompt||"");design.completed.push({label:body.label,fail});
       resolve(fail?json({error:"Örnek tasarım servisi yanıt vermedi. Yeniden deneyebilirsin."},503):json({values:{...(body.leaf?{text:"Canlı tasarım hazır"}:{}),color:"#a14e26",fontSize:30},model:"Yerel örnek",credits:100,spent:0,recipe:"Seçili öğeyi sıcak renk ve belirgin yazıyla düzenle."}));
     }};
     design.pending.push(item);if(!design.hold)setTimeout(()=>{if(design.pending.includes(item))item.finish(false)},1800);
   });
 };
 addEventListener("DOMContentLoaded",()=>{
   const panel=document.getElementById("qa-controls");
   if(!panel)throw new Error("Workspace QA controls are missing");
   for(const[label,fn]of [
     ["Yanıtı beklet",()=>{design.hold=true}],
     ["Tasarım yanıtını tamamla",()=>release(false)],
     ["Tasarım hatasını göster",()=>release(true)],
     ["Otomatik örnek yanıt",()=>{design.hold=false;release(false)}]
   ]){
     const button=document.createElement("button");button.type="button";button.textContent=label;
     button.style.cssText="min-height:36px;margin:2px;padding:6px 10px;cursor:pointer";
     button.onclick=()=>{fn();panel.open=false};panel.append(button);
   }
 });
})();
