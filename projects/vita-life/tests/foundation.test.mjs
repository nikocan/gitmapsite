import './avatar-3d.test.mjs';
import './character-core.test.mjs';
import './voice-gateway.test.mjs';
import './budget-core.test.mjs';
import './auth-gateway.test.mjs';
import './access-policy.test.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {Script} from 'node:vm';
import {validateVision,visionPayload,extractAnswer,requestVision} from '../server/world-vision.mjs';

const html=await readFile(new URL('../index.html',import.meta.url),'utf8');
const scripts=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
const ids=[...html.matchAll(/\sid="([^"]+)"/g)].map(m=>m[1]);
const pages=[...html.matchAll(/<section class="page(?: active)?" id="([^"]+)"/g)].map(m=>m[1]);
const routes=[...html.matchAll(/\sdata-go="([^"]+)"/g)].map(m=>m[1]);
test('inline script syntax',()=>{assert.ok(scripts.length>=12);scripts.forEach((m,i)=>new Script(m[1],{filename:'inline-'+i+'.js'}))});
test('static element IDs are unique',()=>assert.equal(new Set(ids).size,ids.length));
test('14 core pages remain present',()=>{for(const id of ['home','call','chat','stories','life','explore','motion','router','quality','research','agenda','mail','connect','studio'])assert.ok(pages.includes(id),id)});
test('static navigation destinations exist',()=>{for(const id of routes)assert.ok(pages.includes(id),id)});
test('intro and local onboarding controls remain present',()=>{for(const id of ['vin','vin-skip','vin-pause','vin-replay','vin-enter','vl-adult','vl-welcome-start'])assert.ok(ids.includes(id),id)});
test('camera and privacy controls remain present',()=>{for(const id of ['vex-camera','vex-camera-off','vex-gps-off','vwv-consent','vwv-clear','vwv-analyze'])assert.ok(ids.includes(id),id)});
const valid={consent:true,question:' Bu bina nedir? ',image:'data:image/jpeg;base64,/9j/2Q==',detail:'low'};
test('vision input validation',()=>{assert.equal(validateVision(valid).question,'Bu bina nedir?');for(const patch of [{consent:false},{question:' '},{question:'a'.repeat(501)},{image:'https://example.com/image.jpg'},{image:'data:image/jpeg;base64,'+'A'.repeat(900001)},{detail:'invalid'}])assert.ok(validateVision({...valid,...patch}).error)});
test('vision request disables response storage and bounds output',()=>{const p=visionPayload(validateVision(valid),'mock-model');assert.equal(p.store,false);assert.equal(p.max_output_tokens,500);assert.equal(p.input[0].content[1].detail,'low')});
test('vision response parsing',()=>{assert.equal(extractAnswer({output:[{type:'message',content:[{type:'output_text',text:'Test'}]}]}),'Test');assert.equal(extractAnswer({output:[]}),'')});
test('vision provider adapter with mock transport',async()=>{const result=await requestVision(validateVision(valid),{key:'mock-key',model:'mock-model'},async(url,opts)=>{assert.equal(url,'https://api.openai.com/v1/responses');assert.equal(opts.headers.Authorization,'Bearer mock-key');return {ok:true,json:async()=>({output:[{type:'message',content:[{type:'output_text',text:'Test'}]}]})}});assert.equal(result,'Test');await assert.rejects(requestVision(validateVision(valid),{key:'mock-key',model:'mock-model'},async()=>({ok:false})),/provider_error/)});

import './voice-session.test.mjs';
import './rtc-transport.test.mjs';
import './provider-worker.test.mjs';
import './quote-catalog.test.mjs';
import './memory-core.test.mjs';
import './human-expression.test.mjs';

test('embedded expression engine matches standalone module',async()=>{
 const source=await readFile(new URL('../client/human-expression.mjs',import.meta.url),'utf8');
 const inline=source.replace(/export \{createExpression,updateExpression,normalizeCues\};\s*$/,'return {createExpression,updateExpression,normalizeCues};');
 assert.ok(html.includes(inline));
});
import './sample-speech.test.mjs';
import './openai-realtime.test.mjs';
import './realtime-supervisor.test.mjs';
import './realtime-watchdog.test.mjs';
import './runtime-gateway.test.mjs';
import './postgres-closure-store.test.mjs';
import './call-controls.test.mjs';
import './secure-rtc.test.mjs';
