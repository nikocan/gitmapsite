/* Shared foreground requests. The shell owns routing and checks permissions. */
(function (root) {
  "use strict";
  const destinations = new Map([
    ["ana sayfa","ana"],["keşfet","magaza"],["şablonlar","sablonlar"],
    ["uygulamalarım","uygulamalarim"],["projeler","uygulamalarim"],["posta","posta"],
    ["stüdyo","studio"],["sohbet","chat"],["beceriler","beceriler"],["bağlantılar","baglantilar"],
    ["web araştırması","@web"],["web arama","@web"],["tasarım","@design"],
    ["notlar","@notes"],["dallar","@branches"],["önizleme","@preview"]
  ]);
  const fold = s => s.toLocaleLowerCase("tr").normalize("NFD").replace(/[\u0300-\u036f]/g,"").replaceAll("ı","i");
  function command(input) {
    const text = fold(String(input).trim()).replace(/[.!?]+$/,"").replace(/^(?:dot[ ,]+|lutfen )+/,"").replace(/\s+/g," ");
    if (/^(?:(?:bu |acik |son )?(?:pencereyi|paneli|tuvali|asistani|ekrani) )?kapat$/.test(text)) return "@close";
    const match = text.match(/^(.+?) (?:ac|goster|gec|getir)(?: lutfen)?$/);
    if (!match) return "";
    for (const [name,id] of destinations) {
      const prefix = fold(name);
      if (match[1].startsWith(prefix) && /^(?: (?:sayfa|ekran|panel|sekme)(?:si|i|sini|sina|ini|ine|e|sine)?)?['’]?(?:yi|yu|i|u|a|e|ya|ye|na|ne|ni)?$/.test(match[1].slice(prefix.length))) return id;
    }
    return "";
  }
  function front(target) {
    root.dispatchEvent(new CustomEvent("gm:foreground",{detail:target}));
  }
  let sequence = 0;
  function navigate(view) {
    const job = ++sequence;
    const request = {view,accepted:false};
    root.dispatchEvent(new CustomEvent("gm:show-page",{detail:request}));
    if (!request.accepted) return Promise.resolve(false);
    const until = performance.now()+2200;
    return new Promise(resolve => {
      const check = () => {
        if (job !== sequence) return resolve(false);
        const shell = document.querySelector(".app[data-screen]");
        const area = shell?.querySelector(view==="chat"?".cp:not([hidden])":".view-in");
        const visible = area?.getClientRects().length && !area.closest("[hidden],[inert]") &&
          !document.querySelector("dialog[open],.gm-dot,.gm-dot-stage-bg,.ag-right-panel.open,.gm-top-drawer:not([hidden]),[role=dialog][aria-modal=true]:not([hidden]):not([inert])");
        if (shell?.dataset.screen === view && visible) {
          const focus = area.querySelector("h1,h2") || area;
          if (!focus.hasAttribute("tabindex")) focus.tabIndex=-1;
          focus.focus({preventScroll:true});
          return resolve(true);
        }
        if (performance.now() >= until) return resolve(false);
        setTimeout(check,45);
      };
      requestAnimationFrame(check);
    });
  }
  // Pointer coordinates stay local. Touch scrolling and reduced motion bypass the effect.
  function motion() {
    const query = matchMedia("(prefers-reduced-motion: no-preference) and (any-pointer: fine)");
    let active, frame, x, y;
    function clear(){
      cancelAnimationFrame(frame); frame=0;
      if (active) for (const k of ["--glow-x","--glow-y","--tilt-x","--tilt-y"]) active.style.removeProperty(k);
      active=null;
    }
    function paint(){
      frame=0;
      if (!active?.isConnected) return clear();
      const box=active.getBoundingClientRect();
      if (!box.width || !box.height) return;
      const u=Math.min(1,Math.max(0,(x-box.left)/box.width));
      const v=Math.min(1,Math.max(0,(y-box.top)/box.height));
      active.style.setProperty("--glow-x",u*100+"%");
      active.style.setProperty("--glow-y",v*100+"%");
      active.style.setProperty("--tilt-x",(0.5-v)*9+"deg");
      active.style.setProperty("--tilt-y",(u-0.5)*12+"deg");
    }
    function move(e) {
      if (e.pointerType!=="mouse") return;
      const next=e.target.closest?.(".sv-grid article,.night-deck article,.spectrum-gallery-tile,.gm-dot-card,.cp-hello,.home-reference-hero[data-still=false],.studio-room-start[data-still=false],.ag-media-hero,.skl-card");
      if (next!==active) clear();
      if (!next) return;
      active=next; x=e.clientX; y=e.clientY;
      if (!frame) frame=requestAnimationFrame(paint);
    }
    function connect(){
      clear();
      document.removeEventListener("pointermove",move);
      if (query.matches) document.addEventListener("pointermove",move,{passive:true});
    }
    query.addEventListener?.("change",connect);
    document.addEventListener("pointerleave",clear);
    root.addEventListener("blur",clear);
    connect();
  }
  root.GitmappNight={front,navigate,command};
  if(root.document && root.matchMedia) motion();
})(window);
