import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const window={};
runInNewContext(read('spectrum/style-packs.js'),{window});
const {entries,build,prompt,find}=window.GitmappStylePacks;

test('Stil paketleri • üç ayrı paket ve yerel tanıtım görselleri',()=>{
 assert.equal(entries.length,3);
 for(const attr of ['id','key','name','brand','cover'])assert.equal(new Set(entries.map(e=>e[attr])).size,3);
 for(const e of entries){
  assert.ok(e.stylePack);assert.equal(e.type,'Mobil');
  assert.ok(existsSync(new URL('../'+e.cover,import.meta.url)),e.cover);
  assert.ok(e.features.length>=3&&e.rules.length>=4);
 }
 assert.equal(build('yok'),'');assert.equal(prompt('yok'),'');
 assert.equal(find('limon').id,'pack-limon');
});
for(const e of entries)test('Demo • '+e.name,()=>{
 const html=build(e.id);
 assert.ok(html.startsWith('<!DOCTYPE html>'));
 assert.ok(html.includes('<title>'+e.brand+'</title>'));
 assert.ok(html.includes('Örnek veriler · '+e.name));
 assert.match(html,/connect-src 'none'/);
 assert.doesNotMatch(html,/fetch\(|localStorage|sessionStorage|window\.parent|postMessage|<script src|<form\b|https?:\/\//);
 assert.doesNotMatch(html,/undefined|NaN|Infinity/);
 assert.equal((html.match(/class="screen"/g)||[]).length,3);
 assert.equal((html.match(/<nav class="nav"[\s\S]*?<\/nav>/)[0].match(/<button/g)||[]).length,3);
 new Function(html.match(/<script>([\s\S]+)<\/script>/)[1]);
});
for(const e of entries)test('İstem • '+e.name+' tokenları ve kuralları',()=>{
 const p=prompt(e.id);
 assert.ok(p.startsWith('Stil paketi: '+e.name));
 for(const v of [e.tokens.ink,e.tokens.accent,e.tokens.radiusCard,...e.rules])assert.ok(p.includes(v),v);
 assert.match(p,/4\.5:1/);assert.match(p,/Gerçek marka adı veya logosu kullanma/);
});
test('Keşfet • Stil paketleri sekmesi, öne çıkanlar ve Stüdyo kaynağı',async()=>{
 const shell=read('spectrum/studio-seven.js').replace('return {SevenGallery,SevenTheme,SevenMark,SevenWave};','return {source,topicMatch,distinct,items,matches,topics};');
 const w={GitmappStylePacks:window.GitmappStylePacks};
 runInNewContext(shell,{window:w});
 const g=w.GitmappSeven({React:{}});
 assert.equal(g.topics[0],'Stil paketleri');
 // Packs have their own section above the editor's grid and never push existing picks off page one.
 assert.ok(!g.items.some(d=>d.stylePack));
 assert.equal(g.distinct([...entries,...g.items],true).filter(d=>d.stylePack).length,0);
 const shown=read('spectrum/studio-seven.js');
 assert.match(shown,/showRail&&packs\.length>0&&html`<section class="sv-packs"/);
 assert.match(shown,/\[\.\.\.collection,\.\.\.packs,\.\.\.all,\.\.\.archive\]/);
 for(const e of entries){
  assert.ok(g.topicMatch(e,'Stil paketleri'));
  assert.ok(!g.topicMatch(e,'İş araçları'));
  assert.ok(g.topicMatch(e,e.features[0]));
  assert.equal(await g.source(e),build(e.id));
 }
 assert.ok(g.matches(entries[0],['limon','fintech']));
 assert.ok(g.matches(entries[2],['wellness']));
});
test('Keşfet • paket yüklenmezse galeri çalışmaya devam eder',()=>{
 const shell=read('spectrum/studio-seven.js').replace('return {SevenGallery,SevenTheme,SevenMark,SevenWave};','return {items,topicMatch};');
 const w={};runInNewContext(shell,{window:w});
 const g=w.GitmappSeven({React:{}});
 assert.ok(g.items.length>0&&!g.items.some(d=>g.topicMatch(d,'Stil paketleri')));
});
