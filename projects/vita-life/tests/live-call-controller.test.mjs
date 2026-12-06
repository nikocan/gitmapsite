import test from 'node:test';
import assert from 'node:assert/strict';
import {createLiveCallController} from '../client/live-call-controller.mjs';
const now=1700000000000,deadline=now+30000,origin='http://127.0.0.1:8765';
const offer='v=0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111\r\n';
const quote={quoteId:'q1',provider:'openai',model:'model',maxMs:30000,amount:30000,expiresAt:now+60000,currency:'USD',unit:'micro'};
const req={provider:'openai',model:'model',maxMs:30000};
const approval={quoteId:'q1',approvedAmount:30000,consent:true};
function fixture({capture=true,playbackFails=false,stopFails=false}={}){
 const calls=[],phases=[],events=[],listeners=new Map(),winListeners=new Map();
 const track={kind:'audio',readyState:'live',enabled:true,stop(){this.readyState='ended';events.push('track-stop')},addEventListener(){}};
 const stream={getTracks:()=>[track],getAudioTracks:()=>[track]};
 const remote={kind:'remote-stream'};
 const peer={connectionState:'connecting',iceGatheringState:'complete',localDescription:null,
  addTrack(t){assert.equal(t.enabled,false);events.push('add-track')},
  async createOffer(){return {type:'offer',sdp:offer}},
  async setLocalDescription(o){this.localDescription=o},
  async setRemoteDescription(a){assert.equal(a.sdp,offer);assert.equal(track.enabled,false);this.ontrack({track:{kind:'audio'},streams:[remote]});this.connectionState='connected';this.onconnectionstatechange()},
  close(){events.push('peer-close')}
 };
 const audio={srcObject:null,pause(){events.push('pause')},play(){events.push('play');return playbackFails?Promise.reject(Error('blocked')):Promise.resolve()}};
 const doc={hidden:false,addEventListener(n,f){listeners.set(n,f)},removeEventListener(n){listeners.delete(n)}};
 const win={addEventListener(n,f){winListeners.set(n,f)},removeEventListener(n){winListeners.delete(n)}};
 const fetcher=async(url,opts)=>{
  const route=url.split('/').at(-1);calls.push(route);
  assert.equal(opts.headers.Authorization,'Bearer a.b.c');
  let result=route==='quote'?{ok:true,quote}:route==='start'?{ok:true,state:'pending',sessionId:'r1',deadline}:route==='capture'?capture?{ok:true,sessionId:'r1',deadline,iceServers:[]}:{ok:false,code:'CAPTURE_DENIED'}:route==='offer'?{ok:true,sessionId:'r1',answer:{type:'answer',sdp:offer}}:stopFails?{ok:false,code:'STOP_UNAVAILABLE'}:{ok:true,state:'closure_requested'};
  return new Response(JSON.stringify(result),{status:result.ok?200:409,headers:{'content-type':'application/json'}});
 };
 const controller=createLiveCallController({origin,getAccessToken:async()=> 'a.b.c',fetcher,getUserMedia:async()=>{events.push('mic');return stream},createPeer:()=>peer,audio,clock:()=>now,makeRequestId:()=>'r1',onChange:x=>phases.push(x.phase),documentTarget:doc,windowTarget:win});
 return {controller,calls,phases,events,track,peer,audio,doc,listeners,winListeners,remote};
}
async function connect(f){assert.equal((await f.controller.requestQuote(req)).ok,true);return f.controller.approve(approval)}
const tick=()=>new Promise(r=>setImmediate(r));
test('composition: price approval -> reservation -> capture -> SDP -> audio -> local stop',async()=>{const f=fixture();try{
 assert.equal((await connect(f)).ok,true);assert.deepEqual(f.calls,['quote','start','capture','offer']);assert.equal(f.track.enabled,true);assert.equal(f.audio.srcObject,f.remote);assert.equal(f.controller.status().phase,'active');
 assert.equal((await f.controller.stop()).state,'closure_requested');assert.equal(f.track.enabled,false);assert.equal(f.audio.srcObject,null);assert.equal(f.calls.at(-1),'stop');assert.equal(f.controller.status().phase,'closure_requested');
 }finally{await f.controller.dispose()}});
test('composition: denied server capture cannot open microphone',async()=>{const f=fixture({capture:false});try{assert.equal((await connect(f)).code,'CONNECTION_FAILED');assert.equal(f.events.includes('mic'),false);assert.deepEqual(f.calls,['quote','start','capture','stop']);assert.equal(f.audio.srcObject,null)}finally{await f.controller.dispose()}});
test('composition: connection loss requests server stop exactly once',async()=>{const f=fixture();try{await connect(f);f.peer.connectionState='disconnected';f.peer.onconnectionstatechange();await tick();assert.equal(f.track.enabled,false);assert.equal(f.audio.srcObject,null);assert.equal(f.calls.filter(x=>x==='stop').length,1);assert.equal(f.controller.status().phase,'closure_requested')}finally{await f.controller.dispose()}});
test('composition: hidden page prevents new call and stops active media',async()=>{const f=fixture();try{await connect(f);f.doc.hidden=true;f.listeners.get('visibilitychange')();await tick();assert.equal(f.audio.srcObject,null);assert.equal(f.track.enabled,false);assert.equal((await f.controller.requestQuote(req)).code,'CONTROLLER_UNAVAILABLE');assert.equal(f.calls.filter(x=>x==='stop').length,1)}finally{await f.controller.dispose()}});
test('composition: playback failure stops instead of silently leaving call active',async()=>{const f=fixture({playbackFails:true});try{await connect(f);await tick();assert.equal(f.track.enabled,false);assert.equal(f.audio.srcObject,null);assert.equal(f.calls.filter(x=>x==='stop').length,1);assert.notEqual(f.controller.status().phase,'active')}finally{await f.controller.dispose()}});
test('composition: disposal removes listeners and closure failure remains visible',async()=>{const f=fixture({stopFails:true});await connect(f);const r=await f.controller.dispose();assert.equal(r.code,'CLOSURE_UNCONFIRMED');assert.equal(f.controller.status().phase,'reconciliation');assert.equal(f.audio.srcObject,null);assert.equal(f.track.enabled,false);assert.equal(f.listeners.size,0);assert.equal(f.winListeners.size,0);assert.equal((await f.controller.approve(approval)).code,'CONTROLLER_UNAVAILABLE')});
