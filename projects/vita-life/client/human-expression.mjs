// Local synthetic avatar controls, not emotion inference or a realistic human renderer.
// Visemes are timestamped, trusted cues from a future audio adapter. Times are
// relative to the current response's playback clock, never wall-clock arrival time.
const CLIPS=Object.freeze({idle:[0,0,1,.12,0,0,.3],listening:[-3,1,1.03,.25,.03,.1,.4],thinking:[4,-1,.85,.08,0,.35,.3],speaking:[0,0,1,.15,0,0,.4]});
const VISEMES=Object.freeze({sil:[0,0],A:[.9,.1],E:[.48,.55],I:[.25,.7],O:[.65,0],U:[.32,0],M:[0,.05],F:[.16,.22],S:[.18,.4]});
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const lerp=(a,b,t)=>a+(b-a)*t;
function normalizeCues(cues){
 if(!Array.isArray(cues)||cues.length>1200)return null;
 let end=0;const result=[];
 for(const c of cues){
  if(!c||!Number.isSafeInteger(c.start)||!Number.isSafeInteger(c.end)||c.start<end||c.end<=c.start||c.end>3600000||!Object.hasOwn(VISEMES,c.viseme))return null;
  result.push({start:c.start,end:c.end,viseme:c.viseme});end=c.end;
 }
 return result;
}
function createExpression({phase='idle',style='Samimi',turn=0}={}){
 if(!Object.hasOwn(CLIPS,phase)||!['Samimi','Enerjik','Sakin'].includes(style)||!Number.isSafeInteger(turn)||turn<0)throw Error('INVALID_EXPRESSION');
 return {phase,style,turn,cues:[],values:[...CLIPS.idle],lastMs:0};
}
function updateExpression(s,{phase=s.phase,turn=s.turn,cues,elapsedMs=0,deltaMs=16,reducedMotion=false}={}){
 if(!Object.hasOwn(CLIPS,phase)||!Number.isSafeInteger(turn)||turn<s.turn||!Number.isFinite(elapsedMs)||elapsedMs<0||elapsedMs>3600000||!Number.isFinite(deltaMs)||deltaMs<0)return {ok:false,code:'INVALID_FRAME'};
 const changed=turn!==s.turn;
 if(!changed&&phase==='speaking'&&s.phase==='speaking'&&elapsedMs<s.lastMs)return {ok:false,code:'STALE_FRAME'};
 let timeline=changed?[]:s.cues;
 if(cues!==undefined){if(phase!=='speaking')return {ok:false,code:'INVALID_CUES'};timeline=normalizeCues(cues);if(!timeline)return {ok:false,code:'INVALID_CUES'}}
 if(phase!=='speaking')timeline=[];
 const target=[...CLIPS[phase]];
 const strength=s.style==='Enerjik'?1.18:s.style==='Sakin'?.75:1;
 target[0]*=strength;target[3]*=strength;
 if(phase==='speaking'&&!reducedMotion){
  const c=timeline.find(x=>x.start<=elapsedMs&&elapsedMs<x.end);
  if(c){const shape=VISEMES[c.viseme];const envelope=clamp(Math.min((elapsedMs-c.start)/35,(c.end-elapsedMs)/35),0,1);target[4]=shape[0]*envelope;target[3]=clamp(target[3]+shape[1]*envelope*.35,0,1)}
 }
 const alpha=reducedMotion?1:1-Math.exp(-Math.min(deltaMs,100)/70);
 const values=target.map((v,i)=>lerp(s.values[i],v,alpha));
 // Stop mouth movement immediately on interruption/turn change or reduced motion.
 if(phase!=='speaking'||changed||reducedMotion)values[4]=0;
 if(reducedMotion){values[0]=0;values[1]=0;values[5]=0;values[6]=0}
 return {ok:true,state:{...s,phase,turn,cues:timeline,values,lastMs:elapsedMs}};
}
export {createExpression,updateExpression,normalizeCues};
