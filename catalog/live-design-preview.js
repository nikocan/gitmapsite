// Read-only, isolated preview of real streamed HTML; never saved as a project.
(function(root,factory){
  const api=factory();
  if(typeof module==="object"&&module.exports)module.exports=api;
  else root.GM_LIVE_DESIGN=api;
})(typeof window!=="undefined"?window:this,function(){
  const LIMIT=180000, MAX_NODES=1000;
  function extract(raw){
    const text=String(raw||"").slice(0,LIMIT);
    const field=/"html"\s*:\s*"/i.exec(text);
    let value="";
    if(field){
      // Decode only complete JSON string characters, including incomplete streamed JSON.
      const start=field.index+field[0].length;
      let end=start;
      for(let i=start;i<text.length;){
        if(text[i]==='"')break;
        if(text[i]==="\\"){
          if(i+1>=text.length)break;
          if(text[i+1]==="u"){
            if(!/^[0-9a-f]{4}$/i.test(text.slice(i+2,i+6)))break;
            i+=6;
          }else{
            if(!/["\\/bfnrt]/.test(text[i+1]))break;
            i+=2;
          }
        }else{if(text.charCodeAt(i)<32)break;i++}
        end=i;
      }
      try{value=JSON.parse('"'+text.slice(start,end)+'"')}catch{return ""}
    }else{
      const trimmed=text.trimStart();
      const fence=/^\x60{3}(?:html)?\s*\n/i.exec(trimmed);
      value=fence?trimmed.slice(fence[0].length):trimmed;
      value=value.split("\x60\x60\x60")[0];
    }
    if(!/^\s*(?:<!doctype\s+html\b|<html\b|<head\b|<body\b|<main\b|<section\b|<div\b)/i.test(value))return "";
    const last=value.lastIndexOf(">");
    return last<0?"":value.slice(0,last+1);
  }
  const allowed=new Set("main section article aside header footer nav div span p h1 h2 h3 h4 h5 h6 ul ol li dl dt dd table thead tbody tfoot tr th td caption figure figcaption blockquote pre code strong b em i small mark br hr a button label input textarea select option progress meter img".split(" "));
  const drop=new Set("script iframe object embed link meta base noscript template svg math style title".split(" "));
  const safeAttrs=new Set(["class","id","style","title","alt","role","aria-label","aria-hidden","colspan","rowspan","type","placeholder","value","checked","selected","disabled","width","height","max","min"]);
  const policy="default-src 'none'; style-src 'unsafe-inline'; img-src 'none'; font-src 'none'; connect-src 'none'; form-action 'none'; base-uri 'none'; object-src 'none'";
  function snapshot(raw,doc){
    const html=extract(raw);if(!html)return null;
    // A template is inert: generated elements and URLs are never attached to the parent DOM.
    const input=doc.createElement("template");input.innerHTML=html;
    const output=doc.createElement("template");let count=0,css="";
    const body=/<body(?:\s[^>]*)?>/i.test(html);
    for(const style of input.content.querySelectorAll("style")){
      if(css.length<32000)css+=style.textContent.slice(0,32000-css.length)+"\n";
    }
    function copy(node,parent,depth){
      if(count>=MAX_NODES||depth>40)return;
      if(node.nodeType===3){parent.appendChild(doc.createTextNode(node.textContent.slice(0,4000)));return}
      if(node.nodeType!==1)return;
      const name=node.localName.toLowerCase();
      if(drop.has(name))return;
      let next=parent;
      if(allowed.has(name)){
        count++;next=doc.createElement(name);
        for(const a of node.attributes){
          const key=a.name.toLowerCase();if(safeAttrs.has(key))next.setAttribute(key,a.value.slice(0,1000));
        }
        if(name==="img"){next.setAttribute("alt",node.getAttribute("alt")||"Görsel");}
        if(["input","textarea","select","button"].includes(name))next.setAttribute("disabled","");
        parent.appendChild(next);
      }
      for(const child of node.childNodes)copy(child,next,depth+1);
    }
    for(const n of input.content.childNodes)copy(n,output.content,0);
    if(!count)return null;
    // CSP is installed before any model CSS or content; sandbox has no permissions.
    const src='<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="'+policy+'"><meta name="viewport" content="width=device-width,initial-scale=1"><style>html{overflow:hidden}body{margin:12px;font:14px system-ui;color:#222;background:#fff}*{box-sizing:border-box}img{max-width:100%}button,input,textarea,select{font:inherit}</style><style>'+css.replace(/<\/style/gi,"<\\/style")+'</style></head><body>'+output.innerHTML+'</body></html>';
    return {src,count,styled:!!css.trim(),body};
  }
  return {extract,snapshot,LIMIT};
});
