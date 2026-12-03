(function(root,factory){
 const api=factory();if(typeof module==="object"&&module.exports)module.exports=api;else root.GM_STUDIO_LIVE=api;
})(typeof window!=="undefined"?window:globalThis,function(){
 "use strict";
 const LIMIT=600000;
 function partial(value){
  const input=String(value||"").slice(0,LIMIT),start=input.search(/<!doctype\s+html|<html\b|<head\b|<body\b|<main\b/i);
  if(start<0)return null;
  let html=input.slice(start).replace(/<script\b[\s\S]*?(<\/script\s*>|$)/gi,"").replace(/<[^>]*$/,"").replace(/[\x60]{3}[\s\S]*$/,"");
  if(!/<\/style\s*>/i.test(html)||!/<(?:body|main|section|article|header)\b/i.test(html.replace(/<style\b[\s\S]*?<\/style\s*>/gi,""))||html.length<320)return null;
  return html;
 }
 function isolate(value,streaming=false){
  let html=String(value||"").slice(0,LIMIT);
  html=html.replace(/<meta\b[^>]*http-equiv\s*=\s*["']?\s*refresh\b[^>]*>/gi,"");
  if(streaming)html=html.replace(/<script\b[\s\S]*?(<\/script\s*>|$)/gi,"");
  const policy="default-src 'none'; script-src "+(streaming?"'none'":"'unsafe-inline'")+"; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; connect-src 'none'; frame-src 'none'; object-src 'none'; form-action 'none'; base-uri 'none'";
  const meta='<meta http-equiv="Content-Security-Policy" content="'+policy+'">';
  return "<!doctype html>"+meta+html.replace(/^\s*<!doctype[^>]*>/i,"");
 }
 return {partial,isolate};
});