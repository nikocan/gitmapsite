import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {renderQrSvg} from './qr-svg.mjs';
const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');
const window={};
for(const f of ['mobile-transfer','project-qr']) runInNewContext(read('spectrum/'+f+'.js'),{window,URL,TextEncoder});
const {bind,qrLink,Mobile,showTransfer}=window.GMMobileTransfer;
test('mobile-transfer removes 200-card procedural gallery and Shelf',()=>{
 assert.equal(window.GMMobileLab,window.GMMobileTransfer);
 assert.equal(window.GMMobileTransfer.list,undefined);
 assert.equal(window.GMMobileTransfer.Shelf,undefined);
 assert.equal(window.GMMobileTransfer.gallery,undefined);
 assert.equal(typeof Mobile,'function');
 assert.equal(typeof showTransfer,'function');
});
test('QR contains only the project id and matches the server encoder',()=>{
 const u=qrLink('https://gitmapp.com','g82MA');
 assert.equal(u,'https://gitmapp.com/?gm-preview=g82MA');
 assert.equal(window.GMProjectQR(u),renderQrSvg(u));
 assert.match(read('spectrum/mobile-transfer.js'),/sandbox="allow-scripts allow-forms"/);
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
 await assert.rejects(bind(api,'other',app));
 for(let i=0;i<2;i++)await bind(api,'one',app);
 assert.equal(linkedApps.length,1);assert.equal(agent.modules.length,1);
 assert.equal(agent.modules[0].customStyle.mobileLabApp,'demo');
 assert.equal(agent.modules[0].fields[0].label,'Başlık');
});
test('Link denial cannot create a module',async()=>{
 const api=async(method,path)=>{
  if(path.endsWith('/state'))return {agents:[{id:'one',modules:[]}]};
  if(method==='GET')return {linkedApps:[]};
  assert.ok(path.endsWith('/linked-apps'));throw Error('403');
 };
 await assert.rejects(bind(api,'one',{id:'X'}),/403/);
});
