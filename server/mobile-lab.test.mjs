import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {renderQrSvg} from './qr-svg.mjs';
const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');
const window={};
for(const f of ['mobile-lab','project-qr']) runInNewContext(read('spectrum/'+f+'.js'),{window,URL,TextEncoder});
const {list,project,bind,qrLink}=window.GMMobileLab;
test('Keşfet · 200 distinct designs with isolated demo records',()=>{
 assert.equal(new Set(list.map(s=>s.title)).size,200);
 assert.equal(new Set(list.map(s=>s.cat)).size,20);
 const layouts=new Set();
 for(const s of list){
  const h=project(s);
  assert.ok(h.includes('data-mobile-lab="'+s.id+'"'));
  assert.ok(h.includes('<div id="entries"></div>'));
  assert.ok(project(s,true).includes('<span>'+s.a+'</span>'));
  layouts.add(h.match(/<style>([^]*?)<\/style>/)[1]+h.match(/<figure>(.*?)<\/figure>/)[1]);
  new Function(h.split('<script>')[1].split('</script>')[0]);
 }
 assert.equal(layouts.size,200);
});
test('QR contains only the project id and matches the server encoder',()=>{
 const u=qrLink('https://gitmapp.com','g82MA');
 assert.equal(u,'https://gitmapp.com/?gm-preview=g82MA');
 assert.equal(window.GMProjectQR(u),renderQrSvg(u));
 assert.match(read('spectrum/mobile-lab.js'),/sandbox="allow-scripts allow-forms"/);
});
test('Assistant link and module created once on serial retry',async()=>{
 const agent={id:'one',modules:[]},linkedApps=[];
 const api=async(method,path,body)=>{
  if(path.endsWith('/state'))return {agents:[agent]};
  if(path.endsWith('/linked-apps')){
   if(method==='POST')linkedApps.push(body);
   return {linkedApps};
  }
  assert.equal(path,'/api/dot-factory/agents/one/modules');
  agent.modules.push(body);return {module:body};
 };
 const app={id:'demo',title:'Deneme'};
 await assert.rejects(bind(api,'other',app,list[0]));
 for(let i=0;i<2;i++)await bind(api,'one',app,list[0]);
 assert.equal(linkedApps.length,1);assert.equal(agent.modules.length,1);
 assert.equal(agent.modules[0].customStyle.mobileLabApp,'demo');
 assert.equal(agent.modules[0].fields[0].label,'Görev');
});
test('Link denial cannot create a module',async()=>{
 const api=async(method,path)=>{
  if(path.endsWith('/state'))return {agents:[{id:'one',modules:[]}]};
  if(method==='GET')return {linkedApps:[]};
  assert.ok(path.endsWith('/linked-apps'));throw Error('403');
 };
 await assert.rejects(bind(api,'one',{id:'X'},list[3]),/403/);
});
test('Category tools cover overnight shifts, stock, estimates and invalid input',()=>{
 const calc=window.GMMobileLab.calculate;
 assert.equal(calc(0,'23:45','30'),'00:15');
 assert.equal(calc(13,'22:30','06:30'),'480 dakika');
 assert.equal(calc(11,'320','8'),'40 gün');
 assert.equal(calc(15,'80','76'),'-4 adet');
 assert.equal(calc(1,'100','4'),'25 TL');
 assert.match(calc(19,'1','0'),/sıfır/);
 assert.match(calc(18,'-91','8'),/kontrol/);
 for(let i=0;i<20;i++)assert.equal(typeof calc(i,'08:00','10:00'),'string');
});
