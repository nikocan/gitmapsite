// Browser-side transport adapter. No provider credentials or endpoints here.
// A trusted application gateway must authorize each session, reserve budget and supply
// exchangeOffer / ICE configuration. Never use this as an authorization mechanism.
function createRtcTransport({getUserMedia,createPeer,exchangeOffer,makeAbortController=()=>new AbortController(),onTrack=()=>{},onState=()=>{}}={}){
 if(![getUserMedia,createPeer,exchangeOffer,makeAbortController,onTrack,onState].every(x=>typeof x==='function'))throw Error('INVALID_TRANSPORT');
 let current=null,serial=0;
 const stopTracks=stream=>{try{for(const t of stream?.getTracks()??[]){try{t.stop()}catch{}}}catch{}};
 const active=c=>current===c&&!c.closed;
 const notify=(state,id)=>{try{onState({state,id})}catch{}};
 function release(c,reason){
  if(!c||c.closed)return;
  c.closed=true;
  if(current===c)current=null;
  try{c.abort.abort()}catch{}
  if(c.peer){try{c.peer.ontrack=null;c.peer.onconnectionstatechange=null;c.peer.close()}catch{}}
  stopTracks(c.stream);
  notify(reason,c.id);
 }
 function stop(){release(current,'closed')}
 async function start({sessionId,iceServers=[]}={}){
  if(typeof sessionId!=='string'||!/^[A-Za-z0-9_-]{1,128}$/.test(sessionId)||!Array.isArray(iceServers))throw Error('INVALID_SESSION');
  stop();
  const c={id:sessionId,generation:++serial,abort:makeAbortController(),closed:false,peer:null,stream:null};
  current=c;notify('connecting',c.id);
  try{
   const stream=await getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true},video:false});
   if(!active(c)){stopTracks(stream);return {ok:false,code:'CANCELLED'}}
   c.stream=stream;
   const tracks=stream.getAudioTracks();
   if(!tracks.length)throw Error('NO_AUDIO');
   const peer=createPeer({iceServers});c.peer=peer;
   peer.ontrack=e=>{if(active(c)){try{onTrack(e)}catch{}}};
   peer.onconnectionstatechange=()=>{
    if(!active(c))return;
    const state=peer.connectionState;
    if(state==='failed'||state==='closed')release(c,'failed');
    else if(['connected','disconnected','connecting'].includes(state))notify(state,c.id);
   };
   // Wait for complete ICE gathering for non-trickle signaling; timeout is enforced
   // by the gateway-provided exchange function and the application lifecycle.
   for(const t of tracks)peer.addTrack(t,stream);
   const offer=await peer.createOffer();
   if(!active(c))return {ok:false,code:'CANCELLED'};
   await peer.setLocalDescription(offer);
   if(!active(c))return {ok:false,code:'CANCELLED'};
   const answer=await exchangeOffer({sessionId:c.id,peer,signal:c.abort.signal});
   if(!active(c))return {ok:false,code:'CANCELLED'};
   if(answer?.type!=='answer'||typeof answer.sdp!=='string'||!answer.sdp.length||answer.sdp.length>262144)throw Error('INVALID_ANSWER');
   await peer.setRemoteDescription(answer);
   if(!active(c))return {ok:false,code:'CANCELLED'};
   return {ok:true,sessionId:c.id};
  }catch{
   if(!active(c))return {ok:false,code:'CANCELLED'};
   release(c,'failed');
   return {ok:false,code:'TRANSPORT_FAILED'};
  }
 }
 return {start,stop,isActive:()=>Boolean(current&&!current.closed)};
}

export {createRtcTransport};
