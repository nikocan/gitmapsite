// Transport-independent voice session state machine. No mic, network, or billing side effects.
// Server orchestrator must verify identity, consent and durable reservation before start.
// All events are trusted server events, not arbitrary client commands.
const validId=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(x);
const denied=code=>({ok:false,code});
const states=['connecting','listening','thinking','speaking','reconnecting','closing','closed'];
function createVoiceSession({id,userId,tenantId,reservationId,now,maxMs}={}){
 if(![id,userId,tenantId,reservationId].every(validId)||!Number.isSafeInteger(now)||now<0||!Number.isSafeInteger(maxMs)||maxMs<1000||maxMs>3600000||!Number.isSafeInteger(now+maxMs))throw Error('INVALID_SESSION');
 return {id,userId,tenantId,reservationId,phase:'connecting',epoch:1,turn:0,lastSeq:0,lastAt:now,deadline:now+maxMs,retries:0,reason:null};
}
function advance(s,e){
 if(!s||!states.includes(s.phase)||!e||e.sessionId!==s.id)return denied('INVALID_SESSION');
 if(!Number.isSafeInteger(e.seq)||e.seq<=s.lastSeq||!Number.isSafeInteger(e.now)||e.now<s.lastAt)return denied('STALE_EVENT');
 if(e.epoch!==s.epoch)return denied('STALE_TRANSPORT');
 const done=(patch={},effects=[])=>({ok:true,session:{...s,...patch,lastSeq:e.seq,lastAt:e.now},effects});
 const close=reason=>done({phase:'closing',reason},['STOP_CAPTURE','STOP_PLAYBACK','DISCONNECT','RECONCILE_USAGE']);
 if(s.phase==='closed')return denied('SESSION_CLOSED');
 if(s.phase==='closing')return e.type==='transport.closed'?done({phase:'closed'},[]):denied('SESSION_CLOSING');
 if(e.type==='consent.revoked'||e.type==='session.revoked'||e.type==='user.stop'||e.type==='budget.stop')return close(e.type);
 if(e.now>=s.deadline)return close('deadline');
 switch(e.type){
 case 'transport.ready':
  return ['connecting','reconnecting'].includes(s.phase)?done({phase:'listening'},['ENABLE_CAPTURE']):denied('INVALID_STATE');
 case 'user.speech_end':
  return s.phase==='listening'?done({phase:'thinking',turn:s.turn+1},['REQUEST_RESPONSE']):denied('INVALID_STATE');
 case 'assistant.audio':
  return ['thinking','speaking'].includes(s.phase)&&e.turn===s.turn?done({phase:'speaking'},['PLAY_AUDIO']):denied('STALE_RESPONSE');
 case 'assistant.done':
  return ['thinking','speaking'].includes(s.phase)&&e.turn===s.turn?done({phase:'listening'},[]):denied('STALE_RESPONSE');
 case 'user.interrupt':
  return ['thinking','speaking'].includes(s.phase)?done({phase:'listening',turn:s.turn+1},['CANCEL_RESPONSE','STOP_PLAYBACK']):denied('INVALID_STATE');
 case 'transport.lost':
  if(s.retries>=2)return close('retries_exhausted');
  return done({phase:'reconnecting',epoch:s.epoch+1,retries:s.retries+1,turn:s.turn+1},['STOP_CAPTURE','STOP_PLAYBACK','CANCEL_RESPONSE','RECONNECT']);
 case 'tick':return done();
 default:return denied('UNKNOWN_EVENT');
 }
}

export {createVoiceSession,advance};
