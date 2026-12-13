// Screen extraction runs locally. Corner order is TL, TR, BR, BL in source pixel edges.
(function(root){
  "use strict";
  function validate(points,w,h){
    if (!Array.isArray(points) || points.length!==4 || !points.every(p=>p && Number.isFinite(p.x) && Number.isFinite(p.y) && p.x>=0 && p.y>=0 && p.x<=w && p.y<=h)) return false;
    return points.every((a,i)=>{
      const b=points[(i+1)%4], c=points[(i+2)%4];
      return Math.hypot(b.x-a.x,b.y-a.y)>=8 && (b.x-a.x)*(c.y-b.y)-(b.y-a.y)*(c.x-b.x)>32;
    });
  }
  function rectify(input,points){
    const {width:w,height:h,data}=input;
    if(!validate(points,w,h)) throw Error("Köşeler kesişiyor veya alan çok küçük. Köşeleri ekranın çevresine taşı.");
    const [a,b,c,d]=points;
    const dist=(p,q)=>Math.hypot(q.x-p.x,q.y-p.y);
    const width=Math.round((dist(a,b)+dist(d,c))/2), height=Math.round((dist(a,d)+dist(b,c))/2);
    const scale=Math.min(1,2560/Math.max(width,height),1600/Math.sqrt(width*height));
    const W=Math.round(width*scale), H=Math.round(height*scale);
    // Inverse texture mapping from the unit square into a convex quadrilateral.
    const x1=b.x-c.x, x2=d.x-c.x, x3=a.x-b.x+c.x-d.x;
    const y1=b.y-c.y, y2=d.y-c.y, y3=a.y-b.y+c.y-d.y;
    const det=x1*y2-x2*y1, g=(x3*y2-x2*y3)/det, k=(x1*y3-x3*y1)/det;
    const A=b.x-a.x+g*b.x, B=d.x-a.x+k*d.x, C=b.y-a.y+g*b.y, D=d.y-a.y+k*d.y;
    const out=new Uint8ClampedArray(W*H*4);
    for(let y=0;y<H;y++){
      const v=(y+.5)/H;
      for(let x=0;x<W;x++){
        const u=(x+.5)/W, denom=g*u+k*v+1;
        const sx=Math.max(0,Math.min(w-1,(A*u+B*v+a.x)/denom-.5));
        const sy=Math.max(0,Math.min(h-1,(C*u+D*v+a.y)/denom-.5));
        const ix=Math.floor(sx), iy=Math.floor(sy), fx=sx-ix, fy=sy-iy;
        const i=4*(iy*w+ix), j=i+(ix<w-1?4:0), down=iy<h-1?4*w:0;
        for(let z=0;z<4;z++){
          const top=data[i+z]*(1-fx)+data[j+z]*fx;
          const bottom=data[i+down+z]*(1-fx)+data[j+down+z]*fx;
          out[4*(y*W+x)+z]=top*(1-fy)+bottom*fy;
        }
      }
    }
    return {width:W,height:H,data:out};
  }
  function straighten(canvas,points){
    const ctx=canvas.getContext("2d");
    const out=rectify(ctx.getImageData(0,0,canvas.width,canvas.height),points);
    canvas.width=out.width;canvas.height=out.height;
    const image=ctx.createImageData(out.width,out.height);
    image.data.set(out.data);ctx.putImageData(image,0,0);
    return canvas;
  }
  // Five horizontal bands, three local median samples per band. Ignore transparent pixels.
  function measure({width,height,data}){
    const bands=[];
    for(let row=0;row<5;row++){
      const samples=[];
      for(let col=0;col<3;col++){
        const rgb=[[],[],[]];
        for(let i=0;i<9;i++)for(let j=0;j<9;j++){
          const x=Math.floor(width*(col+(i+.5)/9)/3), y=Math.floor(height*(row+(j+.5)/9)/5);
          const off=4*(y*width+x);
          if(data[off+3]>=180)for(let c=0;c<3;c++)rgb[c].push(data[off+c]);
        }
        samples.push(rgb[0].length?"#"+rgb.map(values=>values.sort((a,b)=>a-b)[values.length>>1].toString(16).padStart(2,"0")).join(""):"–");
      }
      bands.push(samples.join(" "));
    }
    return bands.join(" / ");
  }
  function editor(React){
    const {createElement:h,useRef,useState,useLayoutEffect}=React;
    return function ScreenEditor({frame,region,onCancel,onApply}){
      const dialog=useRef(null),paper=useRef(null),drag=useRef(null);
      const {x,y,w,h:height}=region;
      const initial=()=>[[.1,.08],[.9,.08],[.9,.92],[.1,.92]].map(([u,v])=>({x:x+w*u,y:y+height*v}));
      const [points,setPoints]=useState(initial);
      const labels=["Sol üst","Sağ üst","Sağ alt","Sol alt"];
      const valid=validate(points,frame.w,frame.h);
      useLayoutEffect(()=>{
        const el=dialog.current;el.showModal();
        return ()=>el.close();
      },[]);
      function move(i,px,py){
        setPoints(items=>items.map((p,n)=>n!==i?p:{x:Math.max(x,Math.min(x+w,px)),y:Math.max(y,Math.min(y+height,py))}));
      }
      const pos=p=>[(p.x-x)/w*100,(p.y-y)/height*100];
      const corners=points.map(p=>pos(p).join(",")).join(" ");
      return h("dialog",{className:"gm-screen-dialog",ref:dialog,onCancel:e=>{e.preventDefault();onCancel()},"aria-label":"Ekran perspektifini düzelt"},
        h("header",null,h("strong",null,"Ekranı düzelt"),h("button",{type:"button",onClick:onCancel},"Vazgeç")),
        h("p",null,"Dört noktayı ekranın köşelerine sürükle. Telefon çerçevesini dışarıda bırak."),
        h("div",{className:"gm-screen-space"},
          h("div",{className:"gm-screen-crop",ref:paper,style:{aspectRatio:w+"/"+height,width:"min(100cqw, "+(100*w/height)+"cqh)"}},
            h("div",{className:"gm-screen-photo"},h("img",{src:frame.url,alt:"Seçilen alan",draggable:false,style:{width:frame.w/w*100+"%",height:frame.h/height*100+"%",left:-x/w*100+"%",top:-y/height*100+"%"}})),
            h("svg",{viewBox:"0 0 100 100",preserveAspectRatio:"none","aria-hidden":true},
              h("path",{fill:"#030611ac",fillRule:"evenodd",d:"M0,0H100V100H0Z M"+corners+"Z"}),
              h("polygon",{points:corners,stroke:valid?"#f0ff80":"#ff594c",fill:"none",strokeWidth:2,vectorEffect:"non-scaling-stroke"})),
            points.map((p,i)=>h("button",{type:"button",className:"gm-screen-point",key:i,"aria-label":labels[i]+" köşe",
              style:{left:pos(p)[0]+"%",top:pos(p)[1]+"%"},
              onPointerDown:e=>{
                if(e.button!==0||drag.current)return;
                e.currentTarget.setPointerCapture(e.pointerId);
                drag.current={id:e.pointerId,x:e.clientX,y:e.clientY,p};
              },
              onPointerMove:e=>{
                const start=drag.current;if(start?.id!==e.pointerId)return;
                const box=paper.current.getBoundingClientRect();
                move(i,start.p.x+(e.clientX-start.x)*w/box.width,start.p.y+(e.clientY-start.y)*height/box.height);
              },
              onLostPointerCapture:()=>{drag.current=null},
              onKeyDown:e=>{
                const delta={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
                if(!delta)return;e.preventDefault();e.stopPropagation();
                const step=e.shiftKey?10:1;move(i,p.x+step*delta[0],p.y+step*delta[1]);
              }
            })))),
        !valid&&h("p",{role:"alert"},"Köşeleri kesişmeyecek şekilde ayır."),
        h("footer",null,h("button",{type:"button",onClick:()=>setPoints(initial())},"Sıfırla"),
          h("button",{type:"button",className:"btn",disabled:!valid,onClick:()=>onApply(points)},"Ekranı düzleştir")));
    };
  }
  root.GM_REFERENCE_SCREEN={editor,validate,rectify,straighten,measure};
})(window);
