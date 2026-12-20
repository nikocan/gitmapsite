import { randomUUID, createHash } from "node:crypto";
import { lookup } from "node:dns/promises";
import { request } from "node:https";
import { publicUrl } from "./web-reference.mjs";

const digest = value => createHash("sha256").update(JSON.stringify(value)).digest("hex");
const validName = /^[A-Za-z0-9._:/-]{1,120}$/;
const plain = obj => !!obj && typeof obj === "object" && !Array.isArray(obj);
const validAddress = ip => !!publicUrl("https://" + (ip.includes(":") ? "[" + ip + "]" : ip));
const allowed = raw => raw.startsWith("https://") && publicUrl(raw);
const check = ok => { if (!ok) throw new Error("MCP yanıtı geçersiz"); };

// Pin one verified public address per request. No redirects or ambient cookies.
export async function postPublic(url, headers, message) {
  const dest = allowed(url);
  check(dest);
  const host = dest.hostname.replace(/^\[|\]$/g,"");
  const addresses = await lookup(host, { all:true });
  check(addresses.length && addresses.every(a=>validAddress(a.address)));
  const ip = addresses[0];
  return new Promise((resolve,reject)=>{
    const req = request(dest, {
      method:"POST", agent:false, family:ip.family, autoSelectFamily:false,
      lookup:(_name,_opts,cb)=>cb(null,ip.address,ip.family),
      headers, signal:AbortSignal.timeout(15000)
    }, res=>{
      if (res.statusCode<200 || res.statusCode>=300) {
        res.destroy(); reject(new Error("MCP bağlantısı reddedildi")); return;
      }
      const session = res.headers["mcp-session-id"];
      if (!message.id) { res.destroy();resolve({session});return; }
      const stream = String(res.headers["content-type"]).includes("text/event-stream");
      let raw="",size=0;
      res.setEncoding("utf8");
      res.on("error",reject);
      res.on("data",chunk=>{
        size+=Buffer.byteLength(chunk);
        if(size>524288){res.destroy();reject(new Error("Yanıt çok büyük"));return;}
        raw+=chunk;
        if(stream){
          const events=raw.split(/\r?\n\r?\n/); raw=events.pop();
          for(const e of events){
            const data=e.split(/\r?\n/).filter(l=>l.startsWith("data:")).map(l=>l.slice(5)).join("\n");
            if(!data)continue;
            try {const body=JSON.parse(data);if(body.id===message.id){resolve({session,body});res.destroy();return;}}
            catch {res.destroy();reject(new Error("Akış okunamadı"));return;}
          }
        }
      });
      res.on("end",()=>{try{resolve({session,body:JSON.parse(raw)})}catch(e){reject(e)}});
    });
    req.on("error",reject);
    req.end(JSON.stringify(message));
  });
}

function validateArgs(schema,args,need){
  need(plain(args) && Buffer.byteLength(JSON.stringify(args))<=8192,400,"Alanları kontrol et.");
  const properties=schema?.properties||{};
  for(const key of schema?.required||[])need(Object.hasOwn(args,key),400,"Zorunlu alan eksik.");
  for(const [key,value] of Object.entries(args)){
    need(Object.hasOwn(properties,key)&&!["constructor","prototype","__proto__"].includes(key),400,"Tanımsız alan.");
    const spec=properties[key];
    const type=Array.isArray(value)?"array":value===null?"null":typeof value;
    need(!spec.type||spec.type===type||spec.type==="integer"&&Number.isSafeInteger(value),400,"Alan tipi uygun değil.");
    if(spec.enum)need(spec.enum.includes(value),400,"Seçenek geçersiz.");
    if(type==="number")need(Number.isFinite(value)&&!(value<spec.minimum||value>spec.maximum),400,"Sayı sınır dışında.");
    if(type==="string")need(!(value.length<spec.minLength||value.length>spec.maxLength),400,"Metin uzunluğu geçersiz.");
  }
}

export function registerAgentMcpActions({db,route,need,retiredAi,buildHeaders,post=postPublic,now=Date.now}){
  db.exec(`CREATE TABLE IF NOT EXISTS agent_mcp_grants(
    owner TEXT, agent TEXT, server TEXT, tool TEXT, signature TEXT NOT NULL,
    PRIMARY KEY(owner,agent,server,tool));
    CREATE TABLE IF NOT EXISTS agent_mcp_log(
    id TEXT PRIMARY KEY,owner TEXT,agent TEXT,server TEXT,tool TEXT,status TEXT,stamp INTEGER)`);
  const q=sql=>db.prepare(sql);
  const pending=new Map();
  const purge=()=>{for(const [key,p] of pending)if(p.expiry<=now())pending.delete(key)};
  const purgeTimer=setInterval(purge,30000);purgeTimer.unref();
  const path="/api/dot-factory/agents/:id/mcp";
  function owner({user,params,res}){
    res?.setHeader?.("Cache-Control","no-store");
    need(user?.id,401,"Gitmapp hesabına giriş yap.");
    need(q("SELECT 1 FROM dot_agents WHERE id=? AND owner_id=? AND active=1").get(params.id,user.id),404,"Etkin asistan bulunamadı.");
    return [user.id,params.id];
  }
  function list([uid,aid]){
    const grants=q("SELECT * FROM agent_mcp_grants WHERE owner=? AND agent=?").all(uid,aid);
    const rows=q("SELECT * FROM user_mcp_servers WHERE user_id=? AND enabled=1 AND status='connected'").all(uid);
    return rows.flatMap(row=>{
      if(retiredAi(row)||!allowed(row.url))return [];
      let tools;try{tools=JSON.parse(row.tools_json)}catch{return []}
      if(!Array.isArray(tools))return [];
      return tools.filter(t=>t&&typeof t.name==="string"&&validName.test(t.name)&&tools.filter(x=>x?.name===t.name).length===1).map(t=>{
        const signature=digest([row.url,row.name,row.auth_header,row.auth_prefix,row.enc_token,t]);
        const granted=grants.some(g=>g.server===row.id&&g.tool===t.name&&g.signature===signature);
        return {row,signature,info:{server:row.id,provider:row.name,host:new URL(row.url).host,tool:t.name,description:t.description,schema:t.inputSchema,granted}};
      });
    });
  }
  function find(ids,body){
    const item=list(ids).find(x=>x.info.server===body?.server&&x.info.tool===body?.tool);
    need(item,404,"Araç değişti veya bağlantı kapalı. Yeniden yükle.");
    return item;
  }
  function audit(ids,info,status,id=randomUUID()){
    q("INSERT INTO agent_mcp_log VALUES(?,?,?,?,?,?,?)").run(id,...ids,info.server,info.tool,status,now());
  }
  route("GET",path,ctx=>{
    const ids=owner(ctx);
    return {tools:list(ids).map(t=>t.info),history:q("SELECT tool,status,stamp FROM agent_mcp_log WHERE owner=? AND agent=? ORDER BY stamp DESC,rowid DESC LIMIT 5").all(...ids)};
  });
  route("POST",path+"/permission",ctx=>{
    const ids=owner(ctx),b=ctx.body, {info,signature}=find(ids,b);
    need(typeof b.enabled==="boolean",400,"İzin seç.");
    if(b.enabled)q("INSERT OR REPLACE INTO agent_mcp_grants VALUES(?,?,?,?,?)").run(...ids,info.server,info.tool,signature);
    else q("DELETE FROM agent_mcp_grants WHERE owner=? AND agent=? AND server=? AND tool=?").run(...ids,info.server,info.tool);
    for(const [key,p] of pending)if(p.ids[0]===ids[0]&&p.ids[1]===ids[1]&&p.info.server===info.server&&p.info.tool===info.tool)pending.delete(key);
    audit(ids,info,b.enabled?"allowed":"revoked");
    return {ok:true};
  });
  route("POST",path+"/preview",ctx=>{
    const ids=owner(ctx),{info,signature}=find(ids,ctx.body);
    need(info.granted,403,"Bu araç asistana bağlı değil.");
    const args=ctx.body.arguments;
    validateArgs(info.schema,args,need);
    for(const [key,p] of pending)if(p.expiry<=now()||p.ids[0]===ids[0]&&p.ids[1]===ids[1])pending.delete(key);
    need(pending.size<1000,429,"Biraz sonra tekrar dene.");
    const ticket=randomUUID(),expiry=now()+120000;
    pending.set(ticket,{ids,info,signature,args:structuredClone(args),expiry});
    return {ticket,expiry,tool:info.tool,provider:info.provider,host:info.host,arguments:args};
  });
  route("POST",path+"/confirm",async ctx=>{
    const ids=owner(ctx),ticket=ctx.body?.ticket,p=pending.get(ticket);
    need(p&&p.ids[0]===ids[0]&&p.ids[1]===ids[1]&&p.expiry>now(),409,"Önizleme geçersiz. Tekrar hazırla.");
    pending.delete(ticket);
    if(ctx.body.approve!==true){audit(ids,p.info,"cancelled");return {cancelled:true}}
    function verify(){
      owner(ctx);
      const x=find(ids,p.info);
      need(x.info.granted&&x.signature===p.signature,409,"Yetki değişti. Aracı yeniden bağla.");
      return x.row;
    }
    const row=verify(),id=randomUUID();
    audit(ids,p.info,"started",id);
    let sent=false;
    try{
      const headers=buildHeaders(row);
      check(!row.enc_token||headers[row.auth_header]);
      check(Object.keys(headers).every(k=>!/^(host|cookie|connection|transfer-encoding|content-length|proxy-.*|mcp-.*)$/i.test(k)));
      const rpc=async(method,params,notify=false)=>{
        const msg={jsonrpc:"2.0",method,params,...(notify?{}:{id:randomUUID()})};
        const {body,session}=await post(row.url,{...headers},msg);
        if(notify)return;
        check(body?.id===msg.id&&!body.error&&plain(body.result));
        if(session)headers["Mcp-Session-Id"]=session;
        return body.result;
      };
      const init=await rpc("initialize",{protocolVersion:"2025-06-18",capabilities:{},clientInfo:{name:"Gitmapp",version:"9.37.0"}});
      check(["2025-03-26","2025-06-18","2025-11-25"].includes(init.protocolVersion));
      headers["MCP-Protocol-Version"]=init.protocolVersion;
      await rpc("notifications/initialized",{},true);
      const live=await rpc("tools/list",{});
      const matching=live.tools.filter(t=>t.name===p.info.tool);
      check(matching.length===1&&digest(matching[0].inputSchema??null)===digest(p.info.schema??null) && String(matching[0].description||"").replace(/\s+/g," ").trim().slice(0,240)===(p.info.description||""));
      verify();
      sent=true;
      const result=await rpc("tools/call",{name:p.info.tool,arguments:p.args});
      check(!result.isError);
      const text=result.content?.filter(x=>x.type==="text").map(x=>x.text).join("\n")||JSON.stringify(result.structuredContent??"");
      const secret=row.enc_token&&headers[row.auth_header]?.slice((row.auth_prefix??"Bearer ").length);
      const output=secret?text.replaceAll(secret,"[gizli]"):text;
      q("UPDATE agent_mcp_log SET status='done' WHERE id=?").run(id);
      return {ok:true,output:output.slice(0,6000),truncated:output.length>6000};
    }catch{
      q("UPDATE agent_mcp_log SET status=? WHERE id=?").run(sent?"unconfirmed":"stopped",id);
      need(false,502,sent?"Sonuç doğrulanamadı. Tekrarlamadan önce servisi kontrol et.":"Araç çalıştırılmadı. Yetkileri ve bağlantıyı kontrol et.");
    }
  });
  return { close: () => clearInterval(purgeTimer) };
}
