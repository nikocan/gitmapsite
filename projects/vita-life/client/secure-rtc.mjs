// Production-oriented client transport contract; not activated by the demo UI.
// A trusted gateway must enforce consent, reservation, quote and deadline on the server.
// The local deadline and muted tracks are defense-in-depth, not a spending guarantee.
import {createRtcTransport} from './rtc-transport.mjs';
const id=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(x);
function createSecureRtc({authorizeCapture,getUserMedia,createPeer,exchangeOffer,onRemoteAudio=()=>{},onClosed=()=>{},clock=Date.now,setTimer=setTimeout,clearTimer=clearTimeout}={}){
 if(![authorizeCapture,getUserMedia,createPeer,exchangeOffer,onRemoteAudio,onClosed,clock,setTimer,clearTimer].every(x=>typeof x==='function'))throw Error('INVALID_SECURE_RTC');
 let current=null;
 const active=c=>current===c&&!c.closed&&clock()<c.deadline;
 const tracks=s=>{try{return s?.getTracks()||[]}catch{return []}};
 function dispose(c,reason){
  if(!c||c.closed)return;
  c.closed=true;if(current===c)current=null;
  clearTimer(c.timer);try{c.abort.abort()}catch{}
  for(const t of c.tracks){try{t.enabled=false}catch{}}
  try{c.rtc?.stop()}catch{}
  try{onRemoteAudio(null)}catch{}
  c.resolve({ok:false,code:reason});
  try{onClosed({sessionId:c.id,reason})}catch{}
 }
 function stop(){dispose(current,'CANCELLED')}
 function maybeConnect(c){
  if(!active(c)||!c.signaled||!c.connected||c.ready)return;
  if(c.tracks.some(t=>t.readyState==='ended')){dispose(c,'TRACK_ENDED');return}
  c.ready=true;for(const t of c.tracks)t.enabled=true;
  if(c.remote){try{onRemoteAudio(c.remote)}catch{dispose(c,'PLAYBACK_FAILED');return}}
  c.resolve({ok:true,sessionId:c.id});
 }
 async function completeIce(peer,signal){
  if(signal.aborted)throw Error('ABORTED');
  if(peer.iceGatheringState==='complete')return;
  if(typeof peer.addEventListener!=='function')throw Error('ICE_UNAVAILABLE');
  await new Promise((resolve,reject)=>{
   let finished=false;
   function finish(ok){if(finished)return;finished=true;peer.removeEventListener('icegatheringstatechange',check);signal.removeEventListener('abort',abort);ok?resolve():reject(Error('ABORTED'))}
   function check(){if(peer.iceGatheringState==='complete')finish(true)}
   function abort(){finish(false)}
   peer.addEventListener('icegatheringstatechange',check);signal.addEventListener('abort',abort,{once:true});if(signal.aborted)abort();else check();
  });
 }
 async function start({sessionId,deadline}={}){
  const now=clock();
  if(!id(sessionId)||!Number.isSafeInteger(deadline)||deadline<=now||deadline>now+3600000)return {ok:false,code:'INVALID_SESSION'};
  stop();
  const c={id:sessionId,deadline,closed:false,ready:false,connected:false,signaled:false,tracks:[],remote:null,abort:new AbortController(),timer:null,rtc:null,resolve:null};
  const result=new Promise(resolve=>{c.resolve=resolve});current=c;
  c.timer=setTimer(()=>dispose(c,'DEADLINE_EXPIRED'),Math.max(0,deadline-clock()));
  // Run asynchronously so stop/deadline can settle even while a permission prompt is open.
  (async()=>{
   try{
    const grant=await authorizeCapture({sessionId,deadline,signal:c.abort.signal});
    if(!active(c))return;
    if(grant?.ok!==true||grant.sessionId!==sessionId||grant.deadline!==deadline||!Array.isArray(grant.iceServers)){dispose(c,'CAPTURE_DENIED');return}
    c.rtc=createRtcTransport({
     getUserMedia:async opts=>{
      if(!active(c))throw Error('EXPIRED');
      const stream=await getUserMedia(opts);
      const all=tracks(stream);for(const t of all){t.enabled=false}
      if(!active(c)){for(const t of all){try{t.stop()}catch{}}throw Error('CANCELLED')}
      if(!all.length||all.some(t=>t.kind!=='audio')){for(const t of all){try{t.stop()}catch{}}throw Error('INVALID_TRACKS')}
      c.tracks=all;
      for(const t of all)t.addEventListener?.('ended',()=>dispose(c,'TRACK_ENDED'),{once:true});
      return stream;
     },
     createPeer,
     exchangeOffer:async ({peer,signal})=>{
      await completeIce(peer,signal);
      if(!active(c))throw Error('EXPIRED');
      const offer=peer.localDescription;
      if(offer?.type!=='offer'||typeof offer.sdp!=='string'||!offer.sdp.length||offer.sdp.length>262144)throw Error('INVALID_OFFER');
      const answer=await exchangeOffer({sessionId,offer:offer.sdp,signal});
      if(!active(c))throw Error('EXPIRED');
      return answer;
     },
     onTrack:e=>{
      if(!active(c)||e.track?.kind!=='audio')return;
      c.remote=e.streams?.[0]??null;
      if(c.ready&&c.remote){try{onRemoteAudio(c.remote)}catch{dispose(c,'PLAYBACK_FAILED')}}
     },
     onState:e=>{
      if(!active(c))return;
      if(e.state==='connected'){c.connected=true;maybeConnect(c)}
      else if(e.state==='disconnected'||e.state==='failed'||e.state==='closed'){dispose(c,'CONNECTION_LOST')}
     }
    });
    const r=await c.rtc.start({sessionId,iceServers:grant.iceServers});
    if(!active(c))return;
    if(!r.ok){dispose(c,'TRANSPORT_FAILED');return}
    c.signaled=true;maybeConnect(c);
   }catch{if(active(c))dispose(c,'TRANSPORT_FAILED')}
  })();
  return result;
 }
 return {start,stop,isActive:()=>Boolean(current?.ready&&active(current))};
}
export {createSecureRtc};
