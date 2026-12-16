import { createHash } from "node:crypto";
import { openAIBase } from "./studio-gpt.mjs";
import { openAIRealtimeModels, openAIRealtimeSession } from "./openai-realtime.mjs";

// A diagnostic is one isolated voice turn. No microphone, account fallback,
// history, tools, recordings, automatic retries or user-provided instructions.
export async function checkOtiVoice({ key, userId, signal, model, Socket = WebSocket }) {
  const [id] = openAIRealtimeModels(model);
  const url = openAIBase().replace(/^http/, "ws") + "/realtime?model=" + encodeURIComponent(id);
  const unavailable = "Oti ses bağlantısı kurulamadı.";
  if (!key || signal.aborted) throw new Error(unavailable);
  return new Promise((resolve,reject)=>{
    const ws = new Socket(url,{headers:{
      Authorization:"Bearer "+key,
      "OpenAI-Safety-Identifier":createHash("sha256").update("gitmapp-voice:"+userId).digest("hex")
    }});
    let phase="start", responseId="", samples=0, loud=0, transcript="";
    function finish(message) {
      if (phase==="closed") return;
      phase="closed";
      signal.removeEventListener("abort",abort);
      ws.onmessage=null;
      try { ws.close(); } catch {}
      if (message) reject(new Error(message));
      else resolve({ok:true,durationMs:Math.round(samples/24),phrase:"Merhaba, ben Oti."});
    }
    const abort=()=>finish("Ses kontrolü zaman aşımına uğradı.");
    signal.addEventListener("abort",abort,{once:true});
    ws.onerror=ws.onclose=()=>finish(unavailable);
    ws.onmessage=({data})=>{
      try {
        if (typeof data!=="string" || data.length>1500000) return finish(unavailable);
        const event=JSON.parse(data);
        if (event.type==="error" || event.response?.status==="failed") {
          const code=event.error?.code || event.response?.status_details?.error?.code;
          return finish(({invalid_api_key:"Kişisel bağlantı doğrulanamadı.",model_not_found:"Ses modeline erişim bulunamadı.",
            insufficient_quota:"Kişisel API kotası yetersiz.",rate_limit_exceeded:"Ses isteği sınırına ulaşıldı.",
            invalid_value:"Ses oturumu ayarları kabul edilmedi."})[code] || unavailable);
        }
        if (event.type==="session.created" && phase==="start") {
          phase="config";
          const session=openAIRealtimeSession({model:id,voice:"marin",maxOutputTokens:256,
            instructions:"Sen Oti’sin. Doğal İstanbul Türkçesiyle konuş. Tek cümleyle cevap ver."});
          delete session.model;
          session.audio.output.format={type:"audio/pcm",rate:24000};
          ws.send(JSON.stringify({type:"session.update",session}));
        } else if (event.type==="session.updated" && phase==="config") {
          phase="sent";
          ws.send(JSON.stringify({type:"response.create",response:{conversation:"none",output_modalities:["audio"],
            input:[{type:"message",role:"user",content:[{type:"input_text",text:"Sadece şu cümleyi söyle: Merhaba, ben Oti."}]}]}}));
        } else if (event.type==="response.created" && phase==="sent" && event.response?.id) {
          responseId=event.response.id;
          phase="audio";
        } else if (phase==="audio" && event.response_id===responseId && event.type==="response.output_audio.delta") {
          const bytes=Buffer.from(event.delta,"base64");
          if (bytes.length%2 || bytes.toString("base64")!==event.delta || samples+bytes.length/2>240000) return finish(unavailable);
          samples+=bytes.length/2;
          for(let i=0;i<bytes.length;i+=2) if(Math.abs(bytes.readInt16LE(i))>120) loud++;
        } else if (phase==="audio" && event.response_id===responseId && event.type==="response.output_audio_transcript.done") {
          transcript=String(event.transcript || "");
        } else if (event.type==="response.done" && phase==="audio" && event.response?.id===responseId) {
          if (event.response.status!=="completed" || samples<4800 || loud<480) return finish("Oti’den yeterli ses alınamadı.");
          const said=transcript || event.response.output?.[0]?.content?.[0]?.transcript || "";
          if (said.toLocaleLowerCase("tr-TR").replace(/[^a-zı]/g,"")!=="merhababenoti") return finish("Ses geldi ancak Türkçe deneme cümlesi doğrulanamadı.");
          finish();
        }
      } catch { finish(unavailable); }
    };
  });
}

export function registerGopilot({db,route,need,getKey,listModels,useAi,model}) {
  db.exec(`CREATE TABLE IF NOT EXISTS gopilot_accounts(
    user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    provider TEXT NOT NULL CHECK(provider IN ('gitmapp','openai')),
    revision INTEGER NOT NULL DEFAULT 1)`);
  const read=db.prepare("SELECT provider,revision FROM gopilot_accounts WHERE user_id=?");
  const save=db.prepare(`INSERT INTO gopilot_accounts(user_id,provider) VALUES(?,?)
    ON CONFLICT(user_id) DO UPDATE SET provider=excluded.provider,revision=revision+1 WHERE revision=?`);
  const preference=user=>user?.id ? read.get(user.id) || null : null;
  route("PUT","/api/ai/gopilot",async ({user,body})=>{
    need(user,401,"Önce giriş yap.");
    const {provider,revision}=body;
    need(["openai","gitmapp"].includes(provider) && Number.isSafeInteger(revision) && revision>=0,400,"Ödeme hesabı geçersiz.");
    const key=getKey(user,provider);
    need(key,412,"Bu hesabın bağlantısını kontrol et.");
    const ids=await listModels(provider,key);
    need(ids.length,412,"Seçilen hesapta kullanılabilir model yok.");
    need(key===getKey(user,provider) && (preference(user)?.revision || 0)===revision,409,"Hesap değişti. Yenileyip tekrar dene.");
    save.run(user.id,provider,revision);
    return preference(user);
  });
  route("POST","/api/admin/ai/oti-voice-check",async ({user,body,res})=>{
    need(body.confirm===true && preference(user)?.provider==="openai",409,"Önce kişisel hesabını seç.");
    const key=getKey(user,"openai");
    need(key,412,"Kişisel OpenAI hesabı bağlı değil.");
    useAi("oti-voice-check:"+user.id,2,false);
    const controller=new AbortController();
    const stop=()=>controller.abort();
    res.once("close",stop);
    try {
      return await checkOtiVoice({key,userId:user.id,model:model(),signal:AbortSignal.any([controller.signal,AbortSignal.timeout(20000)])});
    } catch(e) {
      return {ok:false,message:/^(Oti|Ses |Kişisel )/.test(e.message) ? e.message : "Ses denemesi tamamlanamadı."};
    } finally { res.off("close",stop); }
  });
  return preference;
}
