// Shared deterministic first frame for the gallery and the exported, offline game.
(function(root){
 const games=[
  ["Kutup Hattı","Sonsuz koşu","Subway Surfers","Şerit değiştir, ışıkları topla ve buzdan kaç.","#14365c","#59f3ed"],
  ["Mercan","Blok bulmacası","Block Blast!","Aynı renkli komşu blokları çiftler halinde temizle.","#482475","#ffae77"],
  ["Yörünge","Ritim","Geometry Dash","Uydu parlak yayın içindeyken dokun.","#24204d","#ff92cd"],
  ["Ada Atlası","Hafıza","Eş bulma","Adaların altındaki sekiz simge çiftini bul.","#114945","#eaff91"]
 ];
 function arcade(canvas,mode,game,cover){
  const ctx=canvas.getContext("2d"),[title,genre,ref,help,sky,accent]=game;
  const colors=[accent,"#ff757f","#f5cd64","#96a1ff","#64dfbb"];
  const box=(x,y,w,h,r,c)=>{ctx.fillStyle=c;ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill()};
  const orb=(x,y,r,c)=>{ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=c;ctx.fill()};
  const text=(v,x,y,s,c="white")=>{ctx.textAlign="center";ctx.font="bold "+s+"px system-ui";ctx.fillStyle=c;ctx.fillText(v,x,y)};
  let lane,fall,angle,goal,board,selected,hiding,score,life,active=false,frame,then;
  function reset(){
   lane=1;fall=0;angle=0.6;goal=4.85;selected=[];hiding=0;score=0;life=3;
   if(mode===1){
    board=Array.from({length:36},(_,i)=>(Math.floor(i/2)*3+Math.floor(i/6))%5);
    if(!cover)for(let i=0;i<36;i+=2)board[i]=board[i+1]=Math.floor(Math.random()*5);
   }else{
    board=Array.from({length:16},(_,i)=>i%8);
    for(let i=15;i>0;i--){const j=Math.floor(Math.random()*(i+1));[board[i],board[j]]=[board[j],board[i]]}
   }
  }
  function draw(){
   const bg=ctx.createLinearGradient(0,0,0,480);bg.addColorStop(0,sky);bg.addColorStop(1,"#080d21");
   box(0,0,400,480,0,bg);
   for(let i=1;i<=63;i++)orb(i*173%400,i*i*71%480,i%3*.55,"#ffffff60");
   if(mode===0){
    orb(200,120,76,accent);
    for(let i=0;i<14;i++)box(i*31,100+i*43%62,32,150,5,"#102240");
    ctx.beginPath();ctx.moveTo(160,160);ctx.lineTo(240,160);ctx.lineTo(420,480);ctx.lineTo(-20,480);ctx.fillStyle="#1b3554";ctx.fill();
    for(let i=-1.5;i<=1.5;i++){
     ctx.strokeStyle=accent+"77";ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(200+27*i,160);ctx.lineTo(200+146*i,480);ctx.stroke();
    }
    for(let i=0;i<4;i++){
     const n=Math.floor(fall)+i,d=(3-i+fall%1)/4;
     const x=200+([0,2,1,0,1,2,2][n%7]-1)*(27+116*d),y=165+280*d;
     if(n%3===0){orb(x,y,6+13*d,"#ffd271");orb(x,y,3+7*d,"#fff6be")}
     else {box(x-24*d,y-22*d,48*d,45*d,6*d,"#fe7884");text("×",x,y+9*d,30*d)}
    }
    const x=200+(lane-1)*120;
    box(x-23,387,46,42,15,accent);box(x-16,396,32,14,6,sky);orb(x+8,403,4,"white");
   } else if(mode===2){
    for(let i=0;i<70;i++){
     let a=i*.08976,r=119+Math.sin(i*1.7)*12;
     orb(200+r*Math.cos(a),245+r*Math.sin(a),3,colors[i%5]+"bb");
    }
    ctx.lineWidth=19;ctx.lineCap="round";ctx.strokeStyle=accent;ctx.beginPath();ctx.arc(200,245,151,goal-.42,goal+.42);ctx.stroke();
    orb(200,245,80,"#ffffff10");orb(200,245,58,"#ffffff10");orb(200,245,39,accent);
    for(let i=12;i>=0;i--)orb(200+151*Math.cos(angle-i*.042),245+151*Math.sin(angle-i*.042),14-i,i?"#ffffff44":"white");
   } else {
    const size=mode===1?6:4,w=336/size;
    board.forEach((v,i)=>{
     if(v<0)return;
     const x=32+i%size*w,y=76+Math.floor(i/size)*w;
     const show=mode===1||selected.includes(i)||cover&&[0,6,9,15].includes(i);
     const c=show?colors[v%5]:"#347d78";
     box(x,y,w-6,w-4,13,c+"88");box(x,y,w-6,w-10,13,c);
     box(x+7,y+5,w-20,5,3,"#ffffff55");
     text(mode===1?["●","◆","▲","✦","■"][v]:show?"♥☀♣★♫♠◆▲"[v]:"?",x+w/2-3,y+w*.57,mode===1?20:36,show?sky:"#d4fff2");
    });
    if(selected.length&&mode===1){let i=selected[0];orb(32+i%6*w+25,76+Math.floor(i/6)*w+22,8,"white")}
   }
   if(!cover){text("Puan  "+score,76,39,19);text(mode===3?"Kalan "+board.filter(v=>v>=0).length:"Can  "+life,329,39,19)}
  }
  reset();draw();if(cover)return;
  const start=document.querySelector("[data-gm-start]"),status=document.querySelector("output");
  function finish(win){
   active=false;cancelAnimationFrame(frame);draw();document.body.dataset.state="done";
   start.hidden=false;start.textContent="Tekrar oyna";status.textContent=(win?"Tamamlandı":"Tur bitti")+" · "+score+" puan";
  }
  function tick(time){
   if(!active)return;
   const dt=Math.max(0,Math.min(.05,(time-then)/1000));then=time;
   if(mode===0){
    const prev=fall;fall+=dt*Math.min(3,1.2+score/80);
    if(Math.floor(prev+.5)!==Math.floor(fall+.5)){
     const n=Math.floor(fall);
     if([0,2,1,0,1,2,2][n%7]===lane){if(n%3===0)score+=10;else life--}else score++;
    }
   }
   if(mode===2)angle=(angle+dt*Math.min(5,2+score/100))%(Math.PI*2);
   if(hiding&&time>=hiding){selected=[];hiding=0}
   if(life<=0)return finish(false);
   if(score>=200)return finish(true);
   draw();frame=requestAnimationFrame(tick);
  }
  function tap(x,y){
   if(!active||hiding)return;
   if(mode===0)lane=Math.max(0,Math.min(2,lane+(x<200?-1:1)));
   else if(mode===2){
    if(Math.cos(angle-goal)>=Math.cos(.42)){goal=(goal+2+Math.random()*2)%(Math.PI*2);score+=10}else life--;
   }else{
    const s=mode===1?6:4,w=336/s,a=Math.floor((x-32)/w),b=Math.floor((y-76)/w),i=b*s+a;
    if(a<0||a>=s||b<0||b>=s||board[i]<0)return;
    const old=selected[0];
    if(i===old){selected=[];return}
    if(old===undefined){selected=[i];return}
    if(mode===1&&Math.abs(old%s-a)+Math.abs(Math.floor(old/s)-b)!==1){selected=[i];return}
    if(board[i]===board[old]){
     board[old]=board[i]=-1;selected=[];score+=10;
     if(board.every(v=>v<0))return finish(true);
     if(mode===1&&!board.some((v,j)=>v>=0&&(j%s<s-1&&board[j+1]===v||board[j+s]===v)))return finish(false);
    }else{selected.push(i);hiding=performance.now()+600;if(mode===1)life--}
   }
  }
  canvas.onpointerdown=e=>{const r=canvas.getBoundingClientRect();tap((e.clientX-r.left)*400/r.width,(e.clientY-r.top)*480/r.height)};
  document.onkeydown=e=>{if(active&&["ArrowLeft","ArrowRight"," "].includes(e.key)){e.preventDefault();tap(e.key==="ArrowLeft"?0:400,0)}};
  function pause(){
   if(!active)return;
   active=false;cancelAnimationFrame(frame);document.body.dataset.state="paused";start.hidden=false;start.textContent="Devam et";status.textContent="Duraklatıldı";
  }
  document.querySelector("#pause").onclick=pause;
  document.onvisibilitychange=()=>{if(document.hidden)pause()};
  start.onclick=()=>{
   if(document.body.dataset.state!=="paused")reset();
   start.hidden=true;active=true;document.body.dataset.state="playing";status.textContent=help;
   then=performance.now();frame=requestAnimationFrame(tick);
  };
 }
 function project(i){
  const game=games[i], [title,genre,,help,,accent]=game;
  return {title,kind:"game",seven:true,previewDevice:"mobile",templatePrompt:genre+" · "+help+" Özgün seviyeler, dokunmatik kontroller ve erişilebilir ses ayarı ekle.",
   html:`<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title>
   <style>*{box-sizing:border-box}body{margin:0;background:#080d21;color:white;text-align:center;font:16px system-ui}main{margin:auto;max-width:440px;padding:12px}header{display:flex;align-items:center;justify-content:space-between}h1{font-size:24px}canvas{display:block;touch-action:none;border-radius:24px;margin:auto;width:min(100%,53dvh)}output{display:block;margin:12px}button{border:0;font:inherit;font-weight:650;padding:12px 24px;background:${accent};color:#0e1930;border-radius:32px}#pause{font-size:14px;background:#24334b;color:white}</style></head><body><main><header><h1>${title}</h1><button id="pause">Duraklat</button></header><canvas width="400" height="480" aria-label="${help}"></canvas><output>${help}</output><button data-gm-start>Oyna</button></main><script>(${arcade.toString()})(document.querySelector("canvas"),${i},${JSON.stringify(game)},false)<\/script></body></html>`};
 }
 root.GMArcade={games,project,cover:(canvas,i)=>canvas&&arcade(canvas,i,games[i],true)};
})(globalThis);
