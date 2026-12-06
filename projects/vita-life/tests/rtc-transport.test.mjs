import test from 'node:test';
import assert from 'node:assert/strict';
import {createRtcTransport} from '../client/rtc-transport.mjs';
const deferred=()=>{let resolve;const promise=new Promise(r=>resolve=r);return {promise,resolve}};
function fixture(over={}){
 const calls=[],states=[],tracks=[{stop(){calls.push('stop-track')}}];
 const stream={getTracks:()=>tracks,getAudioTracks:()=>tracks};
 const peer={connectionState:'connecting',addTrack(){calls.push('add-track')},async createOffer(){return {type:'offer',sdp:'offer'}},async setLocalDescription(){calls.push('local')},async setRemoteDescription(){calls.push('remote')},close(){calls.push('close-peer')}};
 const abort={signal:{},abort(){calls.push('abort')}};
 const deps={getUserMedia:async opts=>{assert.equal(opts.video,false);return stream},createPeer:()=>peer,exchangeOffer:async ({sessionId,signal})=>{assert.equal(sessionId,'v1');assert.equal(signal,abort.signal);return {type:'answer',sdp:'answer'}},makeAbortController:()=>abort,onState:x=>states.push(x.state),...over};
 return {transport:createRtcTransport(deps),calls,states,stream,peer};
}
test('rtc: microphone-only offer and answer, then cleanup',async()=>{const f=fixture();assert.equal((await f.transport.start({sessionId:'v1'})).ok,true);assert.deepEqual(f.calls,['add-track','local','remote']);f.peer.connectionState='connected';f.peer.onconnectionstatechange();assert.equal(f.states.at(-1),'connected');f.transport.stop();assert.deepEqual(f.calls.slice(-3),['abort','close-peer','stop-track']);assert.equal(f.transport.isActive(),false);f.transport.stop();assert.equal(f.calls.length,6)});
test('rtc: cancellation during microphone permission stops late tracks',async()=>{const d=deferred(),f=fixture({getUserMedia:()=>d.promise});const p=f.transport.start({sessionId:'v1'});f.transport.stop();d.resolve(f.stream);assert.equal((await p).code,'CANCELLED');assert.deepEqual(f.calls,['abort','stop-track'])});
test('rtc: malformed answer fails and cleans up',async()=>{const f=fixture({exchangeOffer:async()=>({type:'offer',sdp:'x'})});assert.equal((await f.transport.start({sessionId:'v1'})).code,'TRANSPORT_FAILED');assert.equal(f.transport.isActive(),false);assert.ok(f.calls.includes('stop-track'));assert.equal(f.calls.includes('remote'),false)});
test('rtc: cancellation during signaling ignores late answer',async()=>{const d=deferred(),ready=deferred(),f=fixture({exchangeOffer:()=>{ready.resolve();return d.promise}});const p=f.transport.start({sessionId:'v1'});await ready.promise;f.transport.stop();d.resolve({type:'answer',sdp:'x'});assert.equal((await p).code,'CANCELLED');assert.equal(f.calls.includes('remote'),false)});
test('rtc: microphone denial returns safe error',async()=>{const f=fixture({getUserMedia:async()=>{throw Error('private device information')}});assert.deepEqual(await f.transport.start({sessionId:'v1'}),{ok:false,code:'TRANSPORT_FAILED'});assert.equal(f.transport.isActive(),false)});
test('rtc: failed connection stops capture',async()=>{const f=fixture();await f.transport.start({sessionId:'v1'});f.peer.connectionState='failed';f.peer.onconnectionstatechange();assert.equal(f.transport.isActive(),false);assert.ok(f.calls.includes('stop-track'));assert.equal(f.states.at(-1),'failed')});
