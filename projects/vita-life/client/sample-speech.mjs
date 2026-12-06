// Browser-only sample speech lifecycle. No microphone, provider keys or network API.
// Only a verified locally installed Turkish voice is selected; no silent remote fallback.
function createSampleSpeech({synth,makeUtterance,emit=()=>{},setTimer,clearTimer}={}){
 if(!synth||![makeUtterance,emit,setTimer,clearTimer].every(x=>typeof x==='function'))throw Error('INVALID_SPEECH');
 let current=null,seq=0;
 const signal=(type,turn,extra={})=>{try{emit({type,turn,...extra})}catch{}};
 function stop(reason='cancelled'){
  const c=current;if(!c)return;current=null;clearTimer(c.timer);
  try{synth.cancel()}catch{}
  signal('end',c.turn,{reason});
 }
 function start({text,style='Samimi'}={}){
  stop();
  if(typeof text!=='string'||!text.trim()||text.length>300)return {ok:false,code:'INVALID_TEXT'};
  let voices;try{voices=synth.getVoices()}catch{return {ok:false,code:'VOICE_UNAVAILABLE'}}
  const voice=voices.find(v=>v.localService===true&&/^tr(?:[-_]|$)/i.test(v.lang));
  if(!voice)return {ok:false,code:'LOCAL_TURKISH_VOICE_UNAVAILABLE'};
  const turn=++seq;
  let u;try{u=makeUtterance(text);u.voice=voice;u.lang=voice.lang;u.rate=style==='Enerjik'?1.08:style==='Sakin'?.85:.95}catch{return {ok:false,code:'VOICE_UNAVAILABLE'}}
  const c={turn,timer:null,started:false};current=c;
  function finish(reason){if(current!==c)return;current=null;clearTimer(c.timer);signal('end',turn,{reason})}
  u.onstart=()=>{if(current!==c||c.started)return;c.started=true;signal('start',turn)};
  u.onboundary=e=>{if(current!==c||!c.started||!Number.isSafeInteger(e.charIndex)||e.charIndex<0||e.charIndex>=text.length)return;signal('boundary',turn,{index:e.charIndex})};
  u.onend=()=>finish('completed');u.onerror=()=>finish('error');
  c.timer=setTimer(()=>{if(current===c)stop('timeout')},30000);
  try{synth.speak(u)}catch{stop('error');return {ok:false,code:'SPEECH_FAILED'}}
  return {ok:true,turn};
 }
 return {start,stop,isActive:()=>current!==null};
}
export {createSampleSpeech};
