import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const window={};
runInNewContext(read('spectrum/commerce-tools.js'),{window,URL});
const {entries,build,cover,calculate,sales,campaignLink}=window.GitmappCommerce;
test('Keşfet • 12 distinct tools and local covers',()=>{
 assert.equal(entries.length,12);
 for(const attr of ['id','key','name'])assert.equal(new Set(entries.map(e=>e[attr])).size,12);
 assert.equal(new Set(entries.map(e=>cover(e.id))).size,12);
 assert.equal(build('unknown'),'');assert.equal(cover('unknown'),'');
});
for(const e of entries)test('Preview • '+e.key,()=>{
 const html=build(e.id);
 assert.ok(html.includes('<title>'+e.name+'</title>'));
 assert.ok(html.includes('Örnek veriler'));
 assert.match(cover(e.id),/^data:image\/svg\+xml/);
 assert.doesNotMatch(decodeURIComponent(cover(e.id)),/undefined|NaN|Infinity/);
 assert.doesNotMatch(html,/fetch\(|localStorage|window\.parent|postMessage|<script src|<form\b/);
 assert.match(html,/connect-src 'none'/);
 new Function(html.match(/<script>([\s\S]+)<\/script>/)[1]);
});
test('Keşfet • topic and Studio handoff',async()=>{
 const shell=read('spectrum/studio-seven.js').replace('return {SevenGallery,SevenTheme,SevenMark,SevenWave};','return {source,topicMatch,distinct,items,matches,topics};');
 runInNewContext(shell,{window});
 const g=window.GitmappSeven({React:{}});
 assert.equal(g.distinct(g.items,true).filter(e=>e.commerce).length,12);
 for(const e of entries){
  assert.ok(g.topicMatch(e,'İş araçları'));assert.ok(g.topicMatch(e,e.sector));
  assert.ok(g.topics.includes(e.sector));assert.equal(await g.source(e),build(e.id));
 }
 assert.ok(g.items.some(e=>e.id==='mint'));
 assert.ok(g.matches(entries[1],['roas']));
 assert.ok(g.topicMatch(entries.find(e=>e.key==='page'),'E-ticaret'));
});
test('Margin • all deductions, cost ceiling and zero denominator',()=>{
 const v=calculate('margin',[349,95,52,18,66,9]);assert.ok(Math.abs(v[0]-64.18)<1e-6);assert.ok(Math.abs(v[2]-222/.82)<1e-6);
 const x=calculate('margin',[0,30,20,100,40,0]);assert.equal(x[1],null);assert.equal(x[2],null);assert.equal(x[4],null);
});
test('Ads • ROAS and CPA',()=>{
 assert.deepEqual([...calculate('ads',[100,320,4])],[3.2,25]);assert.deepEqual([...calculate('ads',[0,0,0])],[null,null]);
});
test('Stock • cover and replenishment',()=>{
 const v=calculate('stock',[186,420,30,10,5,14,40]);assert.equal(v[1],210);assert.equal(v[2],180);assert.equal(v[3],14);assert.equal(calculate('stock',[1,0,1,2,3,4,0])[0],null);
});
test('Bundle • free shipping at threshold',()=>{
 assert.deepEqual([...calculate('bundle',[200,2,25,80,300,40,10])],[300,70,100,40,150]);
});
test('SaaS • monthly recurring revenue and churn',()=>{
 assert.deepEqual([...calculate('saas',[240,299,36,12])],[78936,264,7176,5]);assert.equal(calculate('saas',[0,30,2,0])[3],null);
});
test('Funnel and A/B • ratios and missing steps',()=>{
 assert.deepEqual([...calculate('funnel',[100,80,40,4])],[4,20,50,90]);assert.deepEqual([...calculate('test',[1000,50,5])],[5,10,0.5]);
});
test('Sales • TR decimal, spreadsheet paste, refunds and validation',()=>{
 assert.equal(sales('A;B;1;10,80;2,05')[0].net,875);assert.equal(sales('A\tB\t3\t10\t12')[0].net,-200);assert.throws(()=>sales('A;B;1;abc;0'));assert.throws(()=>sales('A;B;1;1,000;0'));
});
test('UTM • preserve target, replace duplicates and reject non-HTTP links',()=>{
 const u=new URL(campaignLink('https://example.com/?n=1&utm_source=a&utm_source=b#f','mağaza','cpc','kış',''));
 assert.equal(u.searchParams.get('n'),'1');assert.equal(u.searchParams.getAll('utm_source').length,1);assert.equal(u.searchParams.get('utm_campaign'),'kış');assert.equal(u.hash,'#f');
 assert.throws(()=>campaignLink('data:text/html,test','a','b','c',''));assert.throws(()=>campaignLink('https://name@example.com','a','b','c',''));
});
test('Kare • lazy local source, sandbox and editor document size',async()=>{
 const asset=read('spectrum/kare-studio.html'),baseURI='https://gitmapp.test/',calls=[];
 let response={ok:true,text:async()=>asset};
 const gallery=read('spectrum/studio-seven.js');
 const shell=gallery.replace('return {SevenGallery,SevenTheme,SevenMark,SevenWave};','return {source,items,distinct,topicMatch,matches};');
 const window={GitmappCommerce:{entries,build,cover}};
 runInNewContext(shell,{window,document:{baseURI},URL,fetch:async(url,opts)=>{calls.push([url.href,opts]);return response}});
 const g=window.GitmappSeven({React:{}});
 const kare=g.items.find(d=>d.kare);
 assert.equal(calls.length,0);
 assert.equal(g.items.filter(d=>g.topicMatch(d,'İş araçları')).length,13);
 for(const topic of ['Reklam','E-ticaret','İş araçları'])assert.ok(g.topicMatch(kare,topic));
 assert.ok(g.matches(kare,['kare','reklam']));
 assert.ok(g.distinct(g.items,true).includes(kare));
 assert.equal(await g.source(kare),asset);
 assert.equal(calls[0][0],baseURI+'spectrum/kare-studio.html?v=8.6.0');
 assert.equal(calls[0][1].credentials,'omit');
 assert.equal(calls[0][1].redirect,'error');
 assert.equal(calls[0][1].mode,'same-origin');
 assert.ok(Buffer.byteLength(asset)<400000);
 assert.match(asset,/connect-src 'none'/);
 assert.doesNotMatch(asset,/postMessage\(|fetch\(|<script src/);
 assert.match(gallery,/srcDoc=\x24\{preview\} sandbox="allow-scripts"/);
 assert.match(read('spectrum/kare-cover.svg'),/data:image\/webp;base64,/);
 new Function(asset.split('<script>')[1].split('</script>')[0]);
 response={ok:true,text:async()=>'<html>404</html>'};await assert.rejects(g.source(kare),/Eksik/);
 response={ok:false};await assert.rejects(g.source(kare),/yüklenemedi/);
});
test('All templates check the work file identity and show a confirmation before import',()=>{
 for(const e of entries){
  const source=build(e.id);
  assert.match(source,/obj.tool!==key/);
  assert.match(source,/Dosyayı uygula/);
  assert.match(source,/checkExtra\(obj.extra\)/);
  assert.match(source,/gitmapp-demo/);
  assert.match(source,/JSON indir/);
 }
});
