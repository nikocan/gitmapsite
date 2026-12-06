import test from 'node:test';
import assert from 'node:assert/strict';
import {createSampleSpeech} from '../client/sample-speech.mjs';
function fixture(){
 const local={localService:true,lang:'tr-TR'},remote={localService:false,lang:'tr-TR'};
 const events=[],utterances=[],timers=new Map();let cancels=0,n=0;
 const synth={getVoices:()=>[remote,local],speak:u=>utterances.push(u),cancel(){cancels++}};
 const speech=createSampleSpeech({synth,makeUtterance:text=>({text}),emit:e=>events.push(e),setTimer:fn=>{timers.set(++n,fn);return n},clearTimer:id=>timers.delete(id)});
 return {speech,synth,events,utterances,timers,local,cancels:()=>cancels};
}
test('speech: selects local Turkish voice and style',()=>{const f=fixture();assert.equal(f.speech.start({text:'Merhaba',style:'Sakin'}).ok,true);assert.equal(f.utterances[0].voice,f.local);assert.equal(f.utterances[0].rate,.85)});
test('speech: refuses remote fallback',()=>{const f=fixture();f.synth.getVoices=()=>[{localService:false,lang:'tr-TR'}];assert.equal(f.speech.start({text:'Merhaba'}).code,'LOCAL_TURKISH_VOICE_UNAVAILABLE');assert.equal(f.utterances.length,0)});
test('speech: emits valid playback and boundary events',()=>{const f=fixture();f.speech.start({text:'Merhaba'});const u=f.utterances[0];u.onboundary({charIndex:0});u.onstart();u.onstart();u.onboundary({charIndex:0});u.onboundary({charIndex:99});u.onend();assert.deepEqual(f.events.map(e=>e.type),['start','boundary','end']);assert.equal(f.speech.isActive(),false);assert.equal(f.timers.size,0)});
test('speech: interrupted stale callbacks ignored',()=>{const f=fixture();f.speech.start({text:'Bir'});const first=f.utterances[0];first.onstart();f.speech.start({text:'İki'});first.onend();first.onboundary({charIndex:0});assert.equal(f.speech.isActive(),true);assert.deepEqual(f.events.map(e=>e.type),['start','end']);f.speech.stop();assert.equal(f.cancels(),2)});
test('speech: timeout cancels pending or playing utterance',()=>{const f=fixture();f.speech.start({text:'Merhaba'});[...f.timers.values()][0]();assert.equal(f.events[0].reason,'timeout');assert.equal(f.speech.isActive(),false);assert.equal(f.cancels(),1)});
test('speech: playback error cleans up',()=>{const f=fixture();f.speech.start({text:'Merhaba'});f.utterances[0].onerror();assert.equal(f.events[0].reason,'error');assert.equal(f.timers.size,0)});
