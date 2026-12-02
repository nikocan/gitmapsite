// Design-only feedback. The self-contained runtime is serialized into the sandboxed canvas.
(function(root,factory){
  const api=factory();
  if(typeof module==="object"&&module.exports)module.exports=api;
  else root.GM_DESIGN_ACTIVITY=api;
})(typeof window!=="undefined"?window:this,function(){
  function createRuntime({window,document,resolveTarget,onResult,theme={}}){
    let current=null,newest=0,disposed=false,frame=0,timer=0,verification=0;
    const host=document.createElement("div");
    host.setAttribute("data-gms-activity","");host.hidden=true;
    host.setAttribute("role","status");host.setAttribute("aria-live","polite");host.setAttribute("aria-atomic","true");
    Object.assign(host.style,{position:"fixed",left:"0",top:"0",width:"1px",height:"1px",pointerEvents:"none",zIndex:"2147483647"});
    const variables={accent:"Highlight",background:"Canvas",text:"CanvasText",error:"CanvasText",radius:"8px",gap:"6px",pad:"8px"};
    for(const [key,fallback] of Object.entries(variables))host.style.setProperty("--cursor-"+key,String(theme[key]||fallback));
    const shadow=host.attachShadow({mode:"open"}),sheet=document.createElement("style");
    sheet.textContent=`
      :host{contain:layout style;isolation:isolate}
      :host([hidden]){display:none!important}
      .cursor{position:absolute;left:0;top:0;width:24px;height:28px;color:var(--cursor-accent);filter:drop-shadow(0 1px 2px var(--cursor-background));transition:opacity 150ms}
      .pointer{display:block;width:18px;height:24px;background:currentColor;clip-path:polygon(0 0,100% 65%,58% 70%,78% 100%,57% 100%,37% 74%,0 100%)}
      .mark{position:absolute;left:14px;top:12px;display:grid;place-items:center;width:18px;height:18px;border-radius:50%;background:var(--cursor-background);color:var(--cursor-accent);font:700 13px/1 system-ui}
      .label{position:absolute;left:26px;top:2px;display:block;width:max-content;max-width:var(--cursor-max-label);padding:var(--cursor-gap) var(--cursor-pad);border-radius:var(--cursor-radius);background:var(--cursor-background);color:var(--cursor-text);font:500 14px/1.35 system-ui;overflow-wrap:anywhere;box-shadow:0 2px 8px color-mix(in srgb,var(--cursor-background) 65%,transparent)}
      :host([data-left]) .label{left:auto;right:8px}
      :host([data-phase="thinking"]) .mark,:host([data-phase="applying"]) .mark{animation:gm-design-pulse 1100ms ease-in-out infinite}
      :host([data-phase="error"]) .mark{color:var(--cursor-error)}
      @keyframes gm-design-pulse{50%{opacity:.45}}
      @media(prefers-reduced-motion:reduce){.cursor,.mark{animation:none!important;transition:none!important}}
      :host([data-reduced-motion]) .cursor,:host([data-reduced-motion]) .mark{animation:none!important;transition:none!important}
    `;
    const cursor=document.createElement("span"),pointer=document.createElement("span"),mark=document.createElement("span"),label=document.createElement("span");
    cursor.className="cursor";pointer.className="pointer";mark.className="mark";label.className="label";
    pointer.setAttribute("aria-hidden","true");mark.setAttribute("aria-hidden","true");
    cursor.append(pointer,mark);shadow.append(sheet,cursor,label);
    // Not under body: vector export and application content traversal cannot include this UI.
    document.documentElement.append(host);
    const media=window.matchMedia?.("(prefers-reduced-motion: reduce)");
    const motion=()=>host.toggleAttribute("data-reduced-motion",!!media?.matches);
    motion();media?.addEventListener?.("change",motion);
    const key=path=>JSON.stringify(path);
    const resolve=path=>{try{return resolveTarget(path)}catch{return null}};
    const clearTimer=()=>{if(timer){window.clearTimeout(timer);timer=0}};
    const clearVerification=()=>{if(verification){window.clearTimeout(verification);verification=0}};
    function position(){
      frame=0;if(disposed||!current)return;
      const el=resolve(current.path);
      if(!el||el!==current.element||!el.isConnected){host.hidden=true;return}
      const r=el.getBoundingClientRect(),w=window.innerWidth,h=window.innerHeight;
      const style=window.getComputedStyle?.(el);
      if(!w||!h||r.width<=0||r.height<=0||r.bottom<=0||r.top>=h||r.right<=0||r.left>=w||style?.visibility==="hidden"||style?.display==="none"){
        host.hidden=true;return;
      }
      const x=Math.max(8,Math.min(w-24,r.right-18)),y=Math.max(8,Math.min(h-36,r.top+Math.min(18,r.height/2)));
      host.style.left=x+"px";host.style.top=y+"px";
      host.toggleAttribute("data-left",x>w/2);
      host.style.setProperty("--cursor-max-label",Math.max(72,Math.min(240,x>w/2?x-16:w-x-32))+"px");
      host.hidden=false;
      // Keep the readable status beside the selection without covering its text.
      const labelHeight=label.getBoundingClientRect().height||32;
      const labelY=r.top>=labelHeight+16?r.top-labelHeight-8:r.bottom+labelHeight+8<h?r.bottom+8:y+32;
      label.style.top=Math.max(8,Math.min(h-labelHeight-8,labelY))-y+"px";
    }
    function schedule(){if(!disposed&&current&&!frame)frame=window.requestAnimationFrame(position)}
    const resize=window.ResizeObserver?new window.ResizeObserver(schedule):null;
    const mutation=window.MutationObserver?new window.MutationObserver(schedule):null;
    mutation?.observe(document.body,{subtree:true,childList:true,attributes:true,characterData:true});
    window.addEventListener("scroll",schedule,true);window.addEventListener("resize",schedule);
    function paint(phase,text){
      current.phase=phase;host.setAttribute("data-phase",phase);
      mark.textContent={thinking:"…",applying:"↗",applied:"✓",error:"!"}[phase]||"";
      label.textContent=String(text||{thinking:"Tasarım hazırlanıyor",applying:"Seçime uygulanıyor",applied:"Tuvalde güncellendi · kaydedilmedi",error:"Değişiklik uygulanamadı"}[phase]).slice(0,160);
      position();
    }
    function invalidate(){
      clearTimer();clearVerification();current=null;host.hidden=true;label.textContent="";host.removeAttribute("data-phase");resize?.disconnect();
      if(frame){window.cancelAnimationFrame(frame);frame=0}
    }
    function update(info){
      if(disposed||!info)return false;
      if(info.phase==="idle"){invalidate();return true}
      const id=info.requestId,path=info.path;
      if(!Number.isSafeInteger(id)||id<1||!Array.isArray(path)||!path.length||!["thinking","applying","error"].includes(info.phase))return false;
      if(id<newest||id===newest&&(!current||current.key!==key(path)))return false;
      if(id>newest){
        if(info.phase==="error")return false;
        invalidate();newest=id;
        const element=resolve(path);if(!element?.isConnected)return false;
        current={id,path,key:key(path),element,phase:info.phase};resize?.observe(element);
      }else if(current.phase==="applied"||current.phase==="error"||current.phase==="applying"&&info.phase==="thinking")return false;
      clearTimer();paint(info.phase,info.label);
      if(info.phase==="error"){clearVerification();timer=window.setTimeout(invalidate,5000)}
      return true;
    }
    function canApply(info){
      if(disposed||!current||current.phase!=="applying"||info?.requestId!==current.id||key(info.path)!==current.key)return false;
      const element=resolve(current.path);return element===current.element&&!!element?.isConnected;
    }
    function verify(info,probe){
      if(!canApply(info)){complete({...info,ok:false});return}
      clearVerification();let attempts=0;
      function check(){
        verification=0;if(!canApply(info)){complete({...info,ok:false});return}
        let ok=false;try{ok=probe()===true}catch{}
        if(ok||attempts++>=25){complete({...info,ok});return}
        // Generated pages may transition their CSS; wait for the real final value.
        verification=window.setTimeout(check,40);
      }
      check();
    }
    function complete(info){
      if(disposed||!current||current.phase!=="applying"||info?.requestId!==current.id||key(info.path)!==current.key)return false;
      clearVerification();
      const element=resolve(current.path),ok=!!info.ok&&element===current.element&&!!element?.isConnected;
      paint(ok?"applied":"error",ok?info.label:info.error||"Öğe değişti. Yeniden seç ve dene.");
      clearTimer();timer=window.setTimeout(invalidate,ok?2600:5000);
      onResult?.({requestId:current.id,path:current.path,ok,error:ok?undefined:info.error||"Seçili öğe doğrulanamadı."});
      return true;
    }
    function dispose(){
      if(disposed)return;invalidate();disposed=true;
      window.removeEventListener("scroll",schedule,true);window.removeEventListener("resize",schedule);window.removeEventListener("pagehide",dispose);
      media?.removeEventListener?.("change",motion);mutation?.disconnect();host.remove();
    }
    window.addEventListener("pagehide",dispose);
    return {update,canApply,verify,complete,invalidate,dispose};
  }
  return {createRuntime};
});
