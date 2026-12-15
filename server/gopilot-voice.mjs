import {randomUUID} from "node:crypto";

// One minute starts only after the WebRTC data channel opens. The browser supplies
// neither the duration nor the charge. A lost client cannot renew or run indefinitely.
export function voiceMeter({db,need,rate,charge,platformKey,clock=Date.now,fetchImpl=fetch}) {
  const active = new Map();
  const q = sql => db.prepare(sql);
  db.exec("CREATE TABLE IF NOT EXISTS gopilot_calls(call_id TEXT PRIMARY KEY, created INTEGER NOT NULL)");
  async function hangup(call,attempt=0) {
    try {
      const response = await fetchImpl("https://api.openai.com/v1/realtime/calls/"+encodeURIComponent(call)+"/hangup", {
        method:"POST",headers:{Authorization:"Bearer "+platformKey()},redirect:"error",signal:AbortSignal.timeout(5000)
      });
      if (response.ok || [404,410].includes(response.status)) {
        q("DELETE FROM gopilot_calls WHERE call_id=?").run(call);
        return;
      }
    } catch {}
    if (attempt<3) setTimeout(()=>hangup(call,attempt+1),2000*(attempt+1)).unref();
    else console.warn("Oti ses oturumu sağlayıcıda kapatılamadı.");
  }
  // The single-process SQLite server may have restarted while a call was live.
  for (const row of q("SELECT call_id FROM gopilot_calls").all()) void hangup(row.call_id);
  function stop(id) {
    const item=active.get(id);
    if (!item) return;
    active.delete(id); clearTimeout(item.timer);
    void hangup(item.call);
  }
  function arm(item) {
    clearTimeout(item.timer);
    item.timer=setTimeout(()=>stop(item.id),Math.max(1,item.expires-clock())).unref();
  }
  return {
    rate,
    prepare(user,quote) {
      const unit=rate();
      need(quote===unit,409,"Dakika ücreti değişti. Oti’yi yeniden aç.");
      need(q("SELECT credits FROM users WHERE id=?").get(user.id)?.credits>=unit,402,"Görüşme için dakikada "+unit+" kredi gerekiyor.");
      return unit;
    },
    register(user,unit,model,location) {
      const call=String(location||"").match(/\/realtime\/calls\/(rtc_[A-Za-z0-9_-]{1,200})\/?$/)?.[1];
      need(call,502,"Ses oturumu doğrulanamadı. Kredi düşülmedi.");
      const id=randomUUID(), now=clock();
      try { q("INSERT INTO gopilot_calls VALUES(?,?)").run(call,now); }
      catch(e) { void hangup(call); throw e; }
      const item={id,call,owner:user.id,model,unit,until:0,expires:now+12000};
      active.set(id,item); arm(item);
      return {id,unit};
    },
    tick(user,{id,end}) {
      const item=active.get(id);
      need(item && item.owner===user.id,404,"Ses görüşmesi bulunamadı.");
      if(end===true){stop(id);return {ended:true};}
      const now=clock();
      if(now>=item.expires) {stop(id);need(false,409,"Ses görüşmesi sona erdi.");}
      let credits,spent=0;
      if(now>=item.until){
        try {
          credits=charge(user,{operation:"voice",provider:"gitmapp",model:item.model,credits:item.unit},"voice");
        } catch(e) { stop(id);throw e; }
        spent=item.unit;
        item.until=(item.until||now)+60000;
      }
      // Renew only on a live pulse. At most five seconds to acknowledge a boundary.
      item.expires=Math.min(now+15000,item.until+5000);
      arm(item);
      return {credits,spent,nextMs:Math.max(1,Math.min(7000,item.until-now))};
    }
  };
}
