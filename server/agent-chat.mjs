// Durable chat inbox. Messages do not start or modify an agent job.
const validId = x => typeof x === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(x);
const validText = x => typeof x === 'string' && x.trim().length > 0 && x.length <= 16000 && !x.includes('\0');
export function createAgentChat(db, now=Date.now) {
  db.exec(`CREATE TABLE IF NOT EXISTS agent_chat_messages (
    seq INTEGER PRIMARY KEY AUTOINCREMENT, owner_id TEXT NOT NULL, project_id TEXT NOT NULL REFERENCES apps(id) ON DELETE CASCADE,
    request_id TEXT NOT NULL, text TEXT NOT NULL, created INTEGER NOT NULL,
    UNIQUE(owner_id,project_id,request_id));
    CREATE INDEX IF NOT EXISTS agent_chat_project ON agent_chat_messages(owner_id,project_id,seq);`);
  const q=s=>db.prepare(s);
  const expose=r=>r?{seq:r.seq,requestId:r.request_id,role:'user',text:r.text,created:r.created,status:'recorded'}:null;
  const cursor=n=>Number.isSafeInteger(n)&&n>=0?n:0;
  function append({owner,project,requestId,text}) {
    if(!validId(owner)||!validId(project)||!validId(requestId)||!validText(text))throw Error('invalid_message');
    q('INSERT OR IGNORE INTO agent_chat_messages(owner_id,project_id,request_id,text,created) VALUES(?,?,?,?,?)').run(owner,project,requestId,text,now());
    const r=q('SELECT * FROM agent_chat_messages WHERE owner_id=? AND project_id=? AND request_id=?').get(owner,project,requestId);
    if(!r||r.text!==text)throw Error('request_conflict');return expose(r);
  }
  function messages(owner,project,after=0) {
    return q('SELECT * FROM agent_chat_messages WHERE owner_id=? AND project_id=? AND seq>? ORDER BY seq LIMIT 101').all(owner,project,cursor(after)).map(expose);
  }
  function status(owner,project) {
    const r=q('SELECT id,status,cleanup_required,updated FROM agent_sessions WHERE owner_id=? AND project_id=? ORDER BY updated DESC,id DESC LIMIT 1').get(owner,project);
    return r?{id:r.id,status:r.status,cleanupRequired:!!r.cleanup_required,updated:r.updated}:null;
  }
  function events(owner,project,session,after=0) {
    if(!q('SELECT 1 FROM agent_sessions WHERE owner_id=? AND project_id=? AND id=?').get(owner,project,session))return null;
    // Only expose lifecycle fields; raw tool payloads may contain sensitive data.
    return q('SELECT seq,type,created FROM agent_events WHERE session_id=? AND seq>? ORDER BY seq LIMIT 201').all(session,cursor(after));
  }
  return {append,messages,status,events};
}
export function registerAgentChat({db,route,need,ownApp,enabled}) {
  const store=createAgentChat(db);
  function scope({user,params}) {
    need(user,401,'Giriş yapın');need(enabled(),503,'Ajan sohbeti pilotu kapalı');
    const a=ownApp(user,params.id);need(a.owner_id===user.id,403,'Proje sahibine ait çalışma alanı');
    return {owner:user.id,project:a.id};
  }
  const page=(rows,limit)=>({items:rows.slice(0,limit),more:rows.length>limit,next:rows.slice(0,limit).at(-1)?.seq??null});
  const root='/api/apps/:id/agent-chat';
  route('GET',root,ctx=>{const {owner,project}=scope(ctx);return {...page(store.messages(owner,project,Number(ctx.url?.searchParams.get("after")??0)),100),session:store.status(owner,project),executionEnabled:false};});
  route('POST',root,ctx=>{const {owner,project}=scope(ctx);const {requestId,text}=ctx.body??{};
    need(validId(requestId)&&validText(text),400,'Geçersiz mesaj');
    let message;try{message=store.append({owner,project,requestId,text});}catch(e){if(e.message==='request_conflict')need(false,409,'Mesaj kimliği daha önce kullanıldı');throw e;}
    return {message,executionEnabled:false};});
  route('GET',root+'/sessions/:session/events',ctx=>{const {owner,project}=scope(ctx);const rows=store.events(owner,project,ctx.params.session,Number(ctx.url?.searchParams.get("after")??0));need(rows!==null,404,'Oturum bulunamadı');return page(rows,200);});
  return store;
}
