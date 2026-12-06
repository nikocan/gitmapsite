// Dependency-free 3D geometry and perspective projection for a stylized local avatar.
// Coordinates are object-local; positive z faces the camera. No face data or network.
// This is a low-poly synthetic renderer, not a photorealistic human.
const clamp=(v,min,max)=>Math.min(max,Math.max(min,v));
const finite=(v,d=0)=>Number.isFinite(v)?v:d;
function mesh({center=[0,0,0],radii=[1,1,1],color='#d6a78b',rings=10,slices=16,upper=false}={}){
 const vertices=[],faces=[];
 const n=clamp(Math.round(finite(rings,10)),4,24),m=clamp(Math.round(finite(slices,16)),8,40);
 for(let i=0;i<=n;i++){const t=i/n*Math.PI*(upper?.5:1);
  for(let j=0;j<m;j++){const p=j/m*2*Math.PI;vertices.push([center[0]+radii[0]*Math.sin(t)*Math.sin(p),center[1]+radii[1]*Math.cos(t),center[2]+radii[2]*Math.sin(t)*Math.cos(p)])}
 }
 for(let i=0;i<n;i++)for(let j=0;j<m;j++){const a=i*m+j,b=i*m+(j+1)%m;faces.push([a,b,b+m,a+m])}
 return {vertices,faces,color};
}
function rotate(v,yaw,pitch,roll){
 const [x,y,z]=v,cy=Math.cos(yaw),sy=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch),cr=Math.cos(roll),sr=Math.sin(roll);
 const a=x*cy+z*sy,b=-x*sy+z*cy,c=y*cp-b*sp,d=y*sp+b*cp;
 return [a*cr-c*sr,a*sr+c*cr,d];
}
function project(v,w,h){
 const scale=Math.min(w,h)*.95/(5-v[2]);
 return [w/2+v[0]*scale,h*.46-v[1]*scale,v[2]];
}
function scene({yaw=0,pitch=0,roll=0,jaw=0,smile=.1,eyes=1,gaze=0,appearance='elif'}={}){
 yaw=clamp(finite(yaw),-.85,.85);pitch=clamp(finite(pitch),-.3,.3);roll=clamp(finite(roll),-.2,.2);
 jaw=clamp(finite(jaw),0,1);smile=clamp(finite(smile),0,1);eyes=clamp(finite(eyes,1),.08,1.3);gaze=clamp(finite(gaze),-1,1);
 const skin='#d9aa8c',hair=appearance==='arda'?'#302c2a':'#473039';
 const head=[
  mesh({center:[0,.28,0],radii:[.86,1.12,.75],color:skin,rings:18,slices:28}),
  mesh({center:[0,.47,-.035],radii:[.91,1.06,.79],color:hair,upper:true,rings:8,slices:28}),
  ...[-1,1].map(k=>mesh({center:[k*.85,.16,0],radii:[.12,.23,.14],color:skin,rings:6,slices:10})),
  mesh({center:[0,.02,.77],radii:[.11,.22,.16],color:'#e3b294',rings:8,slices:12}),
  ...[-1,1].flatMap(k=>[
   mesh({center:[k*.32,.28,.68],radii:[.20,.085*eyes,.065],color:'#fff5ea',rings:8,slices:14}),
   mesh({center:[k*.32+gaze*.035,.28,.735],radii:[.075,.075*eyes,.025],color:'#42342f',rings:6,slices:12}),
   mesh({center:[k*.32,.46,.655],radii:[.22,.032,.055],color:hair,rings:5,slices:12})
  ]),
  mesh({center:[0,-.39-jaw*.04,.674],radii:[.22+smile*.07,.018+jaw*.115,.045],color:'#743d48',rings:8,slices:16}),
 ];
 const body=[mesh({center:[0,-1.07,0],radii:[.34,.49,.33],color:skin,rings:8,slices:16}),mesh({center:[0,-1.85,0],radii:[1.25,.78,.48],color:'#43877f',rings:12,slices:24})];
 return {head,body,yaw,pitch,roll};
}
function polygons(model,w,h){
 if(!Number.isFinite(w)||!Number.isFinite(h)||w<=0||h<=0)return [];
 const out=[];
 for(const [group,move] of [[model.body,false],[model.head,true]])for(const part of group){
  const transformed=part.vertices.map(v=>move?rotate(v,model.yaw,model.pitch,model.roll):rotate(v,model.yaw*.25,0,0));
  const points=transformed.map(v=>project(v,w,h));
  for(const face of part.faces){
   const q=face.map(i=>points[i]);const a=transformed[face[0]],b=transformed[face[1]],c=transformed[face[2]];
   const u=b.map((v,i)=>v-a[i]),v=c.map((v,i)=>v-a[i]);const cross=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
   const len=Math.hypot(...cross);if(len<1e-9)continue;
   // Two-sided painter rendering with a simple diffuse light. Depth-sort faces.
   const light=clamp(.65+.35*Math.abs((cross[0]*-.3+cross[1]*.4+cross[2]*.86)/len),.55,1);
   out.push({points:q,depth:q.reduce((s,p)=>s+p[2],0)/q.length,color:part.color,light});
  }
 }
 return out.sort((a,b)=>a.depth-b.depth);
}
function paintAvatar(ctx,options,w,h){
 ctx.clearRect(0,0,w,h);
 for(const p of polygons(scene(options),w,h)){
  const color=p.color;const rgb=[1,3,5].map(i=>Math.round(parseInt(color.slice(i,i+2),16)*p.light));
  ctx.fillStyle='rgb('+rgb.join(',')+')';ctx.beginPath();p.points.forEach((q,i)=>i?ctx.lineTo(q[0],q[1]):ctx.moveTo(q[0],q[1]));ctx.closePath();ctx.fill();
 }
}
export {mesh,rotate,project,scene,polygons,paintAvatar};
