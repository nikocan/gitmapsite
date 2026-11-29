// Optional component for a saved project. Existing Studio supplies the root,
// project ID and authenticated request adapter; no credentials are persisted here.
const labels={queued:'Sırada',running:'Geliştiriliyor',cancelling:'Durduruluyor',cancelled:'Durduruldu',verified:'Doğrulandı',failed:'Başarısız',timed_out:'Süre sınırı',step_limit:'İşlem sınırı',interrupted:'Kesintiye uğradı'};
export function agentStatus(session){return session?.cleanupRequired?'Güvenli temizlik bekleniyor':labels[session?.status]||'Henüz çalışma yok';}
export function createChatClient({projectId,request}){
  if(typeof projectId!=='string'||!/^[A-Za-z0-9_-]{1,128}$/.test(projectId)||typeof request!=='function')throw Error('invalid_chat_client');
  const path='/api/apps/'+encodeURIComponent(projectId)+'/agent-chat';
  return {page:after=>request('GET',path+'?after='+encodeURIComponent(after||0)),send:(text,requestId)=>request('POST',path,{text,requestId})};
}
export function mountAgentChat({root,projectId,request,pollMs=4000}){
  const client=createChatClient({projectId,request});
  const doc=root.ownerDocument,make=(tag,text)=>{const el=doc.createElement(tag);if(text)el.textContent=text;return el;};
  const section=make('section');section.className='gm-agent-chat';section.setAttribute('aria-label','Ajan sohbeti');
  const heading=make('h2','GitMap AI'),status=make('p','Sohbet yükleniyor'),notice=make('p','Pilot: mesajlar kaydedilir; otonom geliştirme henüz etkin değildir.');
  status.setAttribute('role','status');const list=make('div');list.setAttribute('role','log');list.setAttribute('aria-live','polite');
  const form=make('form'),label=make('label','Yeni talimat'),field=make('textarea'),send=make('button','Gönder'),error=make('p');
  field.maxLength=16000;field.rows=3;field.placeholder='Ne geliştirelim?';label.append(field);send.type='submit';error.setAttribute('role','alert');form.append(label,send,error);section.append(heading,status,notice,list,form);root.append(section);
  let cursor=0,disposed=false,busy=false,pending=null,loading=false,timer;const seen=new Set();
  function add(item){if(seen.has(item.seq))return;seen.add(item.seq);const bubble=make('p',item.text);bubble.style.whiteSpace='pre-wrap';list.append(bubble);}
  async function refresh(){if(disposed||loading)return;loading=true;try{let more=true;while(more&&!disposed){const r=await client.page(cursor);if(disposed)return;for(const item of r.items||[])add(item);const next=r.next;if(r.more&&(!Number.isSafeInteger(next)||next<=cursor))throw Error('cursor');if(Number.isSafeInteger(next)&&next>cursor)cursor=next;more=r.more===true;status.textContent=agentStatus(r.session);notice.textContent='Pilot: mesajlar kaydedilir; otonom geliştirme henüz etkin değildir.';}}catch{if(!disposed)status.textContent='Sohbet bağlantısı kurulamadı. Yeniden denenecek.';}finally{loading=false;}}
  form.addEventListener('submit',async e=>{e.preventDefault();if(disposed||busy)return;const text=field.value;if(!text.trim())return;if(!pending||pending.text!==text)pending={text,requestId:globalThis.crypto.randomUUID()};busy=true;send.disabled=true;field.disabled=true;error.textContent='';try{await client.send(pending.text,pending.requestId);if(disposed)return;field.value='';pending=null;await refresh();}catch{if(!disposed)error.textContent='Mesaj kaydedilemedi. Aynı mesajı tekrar gönderebilirsiniz.';}finally{busy=false;if(!disposed){send.disabled=false;field.disabled=false;}}});
  refresh();timer=setInterval(refresh,Math.max(1000,pollMs));return ()=>{disposed=true;clearInterval(timer);section.remove();};
}
