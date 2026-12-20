import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {test} from "node:test";
import {runInNewContext} from "node:vm";

const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
const demoWindow={};
runInNewContext(read("spectrum/discovery-demos.js"),{window:demoWindow});
const demos=demoWindow.GitmappDiscoveryDemos;
test("Keşfet lists all seven unique, local synthetic scenarios",()=>{
  assert.equal(demos.entries.length,7);
  assert.equal(new Set(demos.entries.map(x=>x.id)).size,7);
  for(const entry of demos.entries){
    assert.ok(entry.summary&&entry.features.length>=2,entry.id);
    const doc=demos.build(entry.id);
    assert.match(doc,/<!doctype html>/i);
    assert.match(doc,/<button\b/i);
    assert.doesNotMatch(doc,/(?:src|action)=["']https?:\/\//i);
  }
  assert.equal(demos.build("not-a-template"),"");
});
test("versioned demo script loads before the gallery, with both presentation styles",()=>{
  const html=read("index.html");
  const demos=html.indexOf('src="spectrum/discovery-demos.js?v=8.1.0"');
  const gallery=html.indexOf('src="spectrum/studio-seven.js?v=');
  const editions=html.indexOf('src="spectrum/editions.js?v=8.5.0"');
  const commerce=html.indexOf('src="spectrum/commerce-tools.js?v=8.6.0"');
  assert.ok(commerce>0&&commerce<gallery);
  assert.ok(demos>0&&editions>demos&&gallery>editions);
  assert.match(html,/href="spectrum\/discovery-refresh\.css\?v=(?:8\.9\.0|9\.\d+\.\d+)"/);
  assert.match(html,/href="catalog\/template-showcase\.css\?v=(?:8\.1\.0|9\.\d+\.\d+)"/);
});

for (const entry of demos.entries) test("demo behavior "+entry.id,()=>{
 const id=entry.id,html=demos.build(id),svg=demos.cover(id);
 assert.ok(svg.startsWith('data:image/svg+xml;'));assert.ok(!html.match(/https?:\/\/|localStorage|fetch\(|postMessage|window\.parent|location\.href/));
 const elements={},images=Array.from(html.matchAll(/<img /g),()=>({}));
 for(const match of html.matchAll(/ id="([A-Za-z0-9]+)"/g)){
  const key=match[1];assert.ok(!elements[key]);elements[key]={addEventListener(k,f){this[k]=f},setAttribute(k,v){this[k]=v}};
 }
 const document={getElementById(key){assert.ok(key in elements,key);return elements[key]},querySelectorAll(selector){return selector==='img'?images:[]}};
 const ctx={window:{addEventListener(){}},document,setInterval,clearInterval};runInNewContext(html.split('<script>')[1].split('</script>')[0],ctx);
 const hit=(...args)=>args.forEach(k=>{const button=elements[k];assert.ok(!button.disabled&&!button.hidden,k);button.click()});
 const output=()=>elements.result.textContent;
 switch(entry.visual){
 case 'shop':hit('pick2','more','add');assert.ok(output().includes('Erik × 2'));assert.ok(output().includes('2.580 TL'));assert.ok(images[0].hidden&&!images[2].hidden);hit('clear');assert.ok(output().includes('boş'));break;
 case 'digital':hit('pick1','summary');assert.ok(output().includes('890 TL'));hit('pick0');assert.equal(output(),'');hit('play');assert.ok(elements.sound.textContent.includes('desteklemiyor'));break;
 case 'hotel':hit('pick1','more','review');assert.ok(output().includes('11.700 TL'));hit('less','less');assert.equal(output(),'');assert.equal(elements.less.disabled,true);break;
 case 'dating':hit('next','hello');assert.ok(output().includes('filmi'));hit('next');assert.equal(output(),'');break;
 case 'social':hit('save1','pick1','join1');assert.equal(elements.people1.textContent,'8 katılımcı');assert.ok(elements.event0.hidden&&!elements.event1.hidden);hit('save1');assert.ok(output().includes('henüz'));break;
 case 'property':hit('compare','pick1');assert.ok(output().includes('5.000 TL'));hit('compare');assert.equal(output(),'');break;
 case 'game':hit('hint');assert.ok(output().includes('5.'));hit('cell4','next','cell0','cell5','cell7','next','cell1','cell2','cell3','cell6','cell8');assert.ok(output().includes('Tebrikler'));hit('next');assert.equal(elements.moves.textContent,'0 hamle');break;
 }
});

test("Keşfet editions have unique, editable documents and matching local artwork",()=>{
 const win={};
 runInNewContext(read("spectrum/editions.js"),{window:win,document:{baseURI:"https://gitmapp.test/"},URL});
 const {entries,build}=win.GitmappEditions;
 assert.equal(entries.length,6);
 for(const field of ["id","name","cover"])assert.equal(new Set(entries.map(item=>item[field])).size,6);
 const layouts=new Set();
 for(const item of entries){
  assert.ok(readFileSync(new URL("../"+item.cover,import.meta.url)).length>10000);
  const doc=build(item.id);
  assert.ok(doc.includes("<title>"+item.name+"</title>"));
  assert.doesNotMatch(doc,/fetch\(|postMessage|window\.parent|localStorage|<form/);
  for(const src of doc.matchAll(/https:\/\/gitmapp.test\/([a-z0-9\/-]+\.webp)/g)){
   assert.ok(readFileSync(new URL("../"+src[1],import.meta.url)).length>1000);
  }
  const script=doc.match(/<script>([\s\S]+)<\/script>/)[1];
  new Function(script);
  layouts.add(doc.match(/<style>([\s\S]+)<\/style>/)[1]);
 }
 assert.equal(layouts.size,entries.length);
 assert.throws(()=>build("unknown"));
});
