import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const window = {};
vm.runInNewContext(readFileSync(new URL("../catalog/reference-screen.js",import.meta.url),"utf8"),{window});
const {rectify,measure,validate}=window.GM_REFERENCE_SCREEN;
const input={width:64,height:80,data:new Uint8ClampedArray(64*80*4)};
for(let y=0;y<80;y++)for(let x=0;x<64;x++)input.data.set([x,y,144,255],4*(y*64+x));
const full=[{x:0,y:0},{x:64,y:0},{x:64,y:80},{x:0,y:80}];

test("Düz ekranı yeniden örneklemek pikselleri değiştirmez",()=>{
  const out=rectify(input,full);
  assert.equal(out.width,64);
  assert.equal(out.height,80);
  assert.equal(Buffer.compare(Buffer.from(out.data),Buffer.from(input.data)),0);
});
test("Perspektif, dört ayrı köşeyi doğru sırada örnekler",()=>{
  const points=[{x:5,y:10},{x:39,y:4},{x:57,y:67},{x:18,y:77}];
  const {width:w,height:h,data}=rectify(input,points);
  assert.ok(w<h);
  for(const [i,pixel] of [0,w-1,w*h-1,w*(h-1)].entries()){
    assert.ok(Math.abs(data[4*pixel]-points[i].x)<2);
    assert.ok(Math.abs(data[4*pixel+1]-points[i].y)<2);
    assert.equal(data[4*pixel+3],255);
  }
});
test("Çapraz, içbükey, eksik, taşan veya dejenere alanlar işlenmez",()=>{
  for(const pts of [[],full.slice(1),full.toReversed(),[full[0],full[2],full[1],full[3]],
      ...[{x:1,y:1},{x:64,y:81},{x:10,y:9},{x:NaN,y:30}].map(p=>full.with(2,p))]){
    assert.equal(validate(pts,64,80),false);
    assert.throws(()=>rectify(input,pts),/Köşeler/);
  }
});
test("Renk ölçümü yerleşimi korur, saydam bölümleri dışlar",()=>{
  const data=new Uint8ClampedArray(3*5*4);
  data.set([255,34,0,255,0,255,64,255,9,0,0,0]);
  data.set([1,2,3,255],56);
  const bands=measure({width:3,height:5,data}).split(" / ");
  assert.equal(bands.length,5);
  assert.equal(bands[0],"#ff2200 #00ff40 –");
  assert.equal(bands.at(-1),"– – #010203");
});
