// Compose the existing call lifecycle, authenticated HTTP client and secure RTC.
// Only explicitly initialized for loopback integration. The public demo stays off.
// The application owns the trusted access-token source and media capability adapters.
import {createVoiceApi} from './voice-api.mjs';
import {createSecureRtc} from './secure-rtc.mjs';
import {createCallControls} from './call-controls.mjs';
function createLiveCallController({origin,getAccessToken,fetcher,getUserMedia,createPeer,audio,clock=Date.now,makeRequestId=()=>crypto.randomUUID(),onChange=()=>{},documentTarget,windowTarget}={}){
 if(!audio||typeof audio.play!=='function'||typeof audio.pause!=='function')throw Error('AUDIO_ELEMENT_REQUIRED');
 const api=createVoiceApi({origin,getAccessToken,fetcher});
 let controls,rtc,disposed=false,stopping=null,playbackGeneration=0;
 const clearAudio=()=>{playbackGeneration++;try{audio.pause()}catch{}try{audio.srcObject=null}catch{}};
 function notify(x){try{onChange(x)}catch{}}
 function onRemoteAudio(stream){
  clearAudio();if(!stream||disposed)return;
  const g=playbackGeneration;
  try{audio.srcObject=stream;Promise.resolve(audio.play()).catch(()=>{if(g===playbackGeneration&&!disposed)void stop()})}
  catch{if(g===playbackGeneration&&!disposed)void stop()}
 }
 // Publish a stop guard before controls.stop() synchronously closes its RTC.
 function stop(){
  if(stopping)return stopping;
  let resolve;const pending=new Promise(r=>{resolve=r});stopping=pending;
  clearAudio();
  (async()=>{let result;try{result=await controls.stop()}catch{result={ok:false,code:'CLOSURE_UNCONFIRMED'}}if(stopping===pending)stopping=null;resolve(result)})();
  return pending;
 }
 rtc=createSecureRtc({authorizeCapture:api.authorizeCapture,exchangeOffer:api.exchangeOffer,getUserMedia,createPeer,clock,onRemoteAudio,onClosed:e=>{
  const status=controls?.status();
  // During initial connection approve() handles failed transport itself.
  if(!stopping&&status?.phase==='active'&&status.requestId===e.sessionId)void stop();
 }});
 controls=createCallControls({api,transport:rtc,makeRequestId,clock,onChange:notify});
 const unavailable=()=>({ok:false,code:'CONTROLLER_UNAVAILABLE'});
 const pageLeave=e=>{if(e.detail?.from==='call')void stop()};
 const visibility=()=>{if(documentTarget?.hidden)void stop()};
 const pageHide=()=>{void stop()};
 documentTarget?.addEventListener('vita:page-leave',pageLeave);
 documentTarget?.addEventListener('visibilitychange',visibility);
 windowTarget?.addEventListener('pagehide',pageHide);
 function dispose(){
  if(disposed)return stopping||Promise.resolve({ok:true,state:'disposed'});
  disposed=true;
  documentTarget?.removeEventListener('vita:page-leave',pageLeave);
  documentTarget?.removeEventListener('visibilitychange',visibility);
  windowTarget?.removeEventListener('pagehide',pageHide);
  return stop();
 }
 return {
  requestQuote:req=>disposed||documentTarget?.hidden?Promise.resolve(unavailable()):controls.requestQuote(req),
  approve:req=>disposed||documentTarget?.hidden?Promise.resolve(unavailable()):controls.approve(req),
  stop,dispose,status:controls.status
 };
}
export {createLiveCallController};
