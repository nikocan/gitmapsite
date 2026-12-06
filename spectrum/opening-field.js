(() => {
 "use strict";

 function mount(canvas, composer) {
  const scene = canvas.parentElement;
  const context = canvas.getContext("2d");
  if (!context || !composer) return;

  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const forced = matchMedia("(forced-colors: active)");
  const finePointer = matchMedia("(any-pointer: fine)");
  const pointer = {x:0,y:0,clientX:0,clientY:0,level:0,inside:false};
  let points=[], palette=[], size, anchor, focused=composer.contains(document.activeElement);
  let visible=true, needsMeasure=true, request=0, lastTime=0, elapsed=0, focusLevel=Number(focused);

  const random = seed => {
   const value=Math.sin(seed*127.1+311.7)*43758.5453;
   return value-Math.floor(value);
  };

  function measure() {
   const bounds=canvas.getBoundingClientRect();
   const input=composer.getBoundingClientRect();
   const width=Math.round(bounds.width), height=Math.round(bounds.height);
   if (width<1 || height<1 || !input.width) return false;

   const scale=Math.min(window.devicePixelRatio||1,1.75,Math.sqrt(1400000/(width*height)));
   if (!size || size.width!==width || size.height!==height || size.scale!==scale) {
    canvas.width=Math.max(1,Math.round(width*scale));
    canvas.height=Math.max(1,Math.round(height*scale));
    context.setTransform(canvas.width/width,0,0,canvas.height/height,0,0);
    const step=Math.max(width<560?20:23,Math.sqrt(width*height/570));
    points=[];
    for(let y=step/2,row=0;y<height;y+=step,row++){
     for(let x=step/2,column=0;x<width;x+=step,column++){
      const seed=1+row*97+column*7;
      points.push({x:x+(random(seed)-.5)*step*.76,y:y+(random(seed+19)-.5)*step*.76,
       r:.55+random(seed+37)*.68,tint:random(seed+59),drift:random(seed+73)});
     }
    }
    size={width,height,scale};
   }
   const style=getComputedStyle(scene);
   palette=["dots","accent","heat"].map(role=>style.getPropertyValue("--field-"+role).trim());
   anchor={x:input.left-bounds.left+input.width/2,y:input.top-bounds.top+input.height/2,
    rx:input.width/2+24,ry:input.height/2+20};
   canvas.style.setProperty("--field-anchor-x",100*anchor.x/width+"%");
   canvas.style.setProperty("--field-anchor-y",100*anchor.y/height+"%");
   if(!pointer.level){
    pointer.x=pointer.clientX-bounds.left;
    pointer.y=pointer.clientY-bounds.top;
   }
   needsMeasure=false;
   return true;
  }

  function draw(progress) {
   const {width,height}=size;
   context.clearRect(0,0,width,height);
   const gather=.23+progress*.46+(motion.matches?0:focusLevel*.12);
   const lightRadius=Math.min(172,width*.38);
   for(const dot of points){
    const dx=dot.x-anchor.x,dy=dot.y-anchor.y;
    const oval=Math.hypot(dx/anchor.rx,dy/anchor.ry);
    const distance=Math.abs(oval-1);
    const near=1-Math.min(1,distance/2.8);
    const shift=oval>1?(1-1/oval)*near*near*gather*(.48+dot.drift*.52):0;
    const x=dot.x-dx*shift,y=dot.y-dy*shift;
    const awayFromInput=Math.max(0,Math.min(1,(oval-.78)*3.6));
    const edge=Math.exp(-distance*2.2)*awayFromInput;
    const px=x-pointer.x,py=y-pointer.y;
    const proximity=Math.max(0,1-Math.hypot(px,py)/lightRadius);
    const spark=proximity*proximity*pointer.level;
    const brightness=.08+dot.drift*.14+edge*(.27+focusLevel*.12)*progress+spark*.69;
    const tint=spark>.18?(dot.tint>.83?palette[2]:palette[1]):edge>.48&&dot.tint>.45?palette[1]:palette[0];
    const radius=dot.r*(.85+edge*.36+spark*1.55);
    context.globalAlpha=Math.min(1,brightness*awayFromInput);
    context.fillStyle=tint;
    context.beginPath();
    context.ellipse(x-px*spark*.065,y-py*spark*.065,radius*(1+spark*.72),radius,0,0,Math.PI*2);
    context.fill();
   }
   context.globalAlpha=1;
  }

  function schedule() {
   if(!request && visible && !document.hidden && !forced.matches) request=requestAnimationFrame(frame);
  }

  function frame(time) {
   request=0;
   if(!visible || document.hidden || forced.matches) return;
   if(needsMeasure && !measure()) return;
   const delta=lastTime?Math.min(50,time-lastTime):16;
   lastTime=time;
   elapsed=motion.matches?1450:Math.min(1450,elapsed+delta);
   const progress=1-(1-elapsed/1450)**3;
   const focusTarget=Number(focused);
   focusLevel+=(focusTarget-focusLevel)*(1-Math.exp(-delta/132));
   if(motion.matches || Math.abs(focusTarget-focusLevel)<.012) focusLevel=focusTarget;
   const target=pointer.inside && finePointer.matches && !motion.matches ? 1 : 0;
   let moving=false;
   if(target){
    const bounds=canvas.getBoundingClientRect();
    const x=pointer.clientX-bounds.left,y=pointer.clientY-bounds.top;
    const step=1-Math.exp(-delta/91);
    if(!pointer.level){pointer.x=x;pointer.y=y}
    pointer.x+=(x-pointer.x)*step;
    pointer.y+=(y-pointer.y)*step;
    moving=Math.abs(x-pointer.x)+Math.abs(y-pointer.y)>.5;
   }
   pointer.level+=(target-pointer.level)*(1-Math.exp(-delta/(target?98:210)));
   if(Math.abs(target-pointer.level)<.012) pointer.level=target;
   draw(progress);
   if(elapsed<1450 || moving || pointer.level!==target || focusLevel!==focusTarget) schedule();
   else lastTime=0;
  }

  function refresh() {
   needsMeasure=true;
   schedule();
  }
  function move(event) {
   if(motion.matches || !finePointer.matches || event.pointerType==="touch") return;
   pointer.inside=true;
   pointer.clientX=event.clientX;
   pointer.clientY=event.clientY;
   schedule();
  }
  function leave() {
   pointer.inside=false;
   schedule();
  }
  function focus(event) {
   const active=event.type==="focusin"?event.target:event.relatedTarget;
   const next=!!active && active.nodeType===1 && composer.contains(active);
   if(next!==focused){focused=next;schedule()}
  }
  function preference() {
   pointer.inside=false;
   pointer.level=0;
   refresh();
  }
  function pause() {
   cancelAnimationFrame(request);
   request=0;
   lastTime=0;
  }
  function visibility() {
   if(document.hidden){pointer.inside=false;pointer.level=0;pause()}
   else refresh();
  }

  const resize=new ResizeObserver(refresh);
  resize.observe(canvas);
  resize.observe(composer);
  const intersection=new IntersectionObserver(([entry])=>{
   visible=entry.isIntersecting;
   if(visible) refresh();
   else {pointer.inside=false;pointer.level=0;pause()}
  });
  intersection.observe(canvas);
  const theme=new MutationObserver(refresh);
  theme.observe(document.documentElement,{attributes:true,attributeFilter:["data-appearance","data-appearance-explicit","data-spectrum"]});
  scene.addEventListener("pointermove",move,{passive:true});
  scene.addEventListener("pointerleave",leave,{passive:true});
  scene.addEventListener("focusin",focus);
  scene.addEventListener("focusout",focus);
  document.addEventListener("visibilitychange",visibility);
  for (const media of [motion,forced,finePointer]) media.addEventListener("change",preference);
  refresh();

  return ()=>{
   pause();
   resize.disconnect();
   intersection.disconnect();
   theme.disconnect();
   scene.removeEventListener("pointermove",move);
   scene.removeEventListener("pointerleave",leave);
   scene.removeEventListener("focusin",focus);
   scene.removeEventListener("focusout",focus);
   document.removeEventListener("visibilitychange",visibility);
   for (const media of [motion,forced,finePointer]) media.removeEventListener("change",preference);
  };
 }

 window.GitmappOpeningField={mount};
})();
