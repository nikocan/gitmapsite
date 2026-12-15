// Local fixture only. No microphone, account, API key or external network.
import { createRequire } from "node:module";
import assert from "node:assert/strict";
import {renderPersonalAgentMobileAppHtml} from "../../server/personal-agent-mobile-app.mjs";
const {chromium} = createRequire(import.meta.url)("playwright");
const browser = await chromium.launch({executablePath:process.env.UI_AUDIT_CHROMIUM});
try{
for(const [w,h,theme] of [[390,844,'dark'],[320,568,'light'],[820,1024,'dark'],[1366,768,'light']]){
 const page=await browser.newPage({viewport:{width:w,height:h},hasTouch:true})
 page.setDefaultTimeout(3000)
 const errors=[], calls=[], chunks=[]; const answer='İlk toplantın saat onda. '+ 'Cümle. '.repeat(210)
 page.on('pageerror',e=>{errors.push(e);console.log(e)})
 await page.addInitScript(()=>{
 window.sent=[];window.stops=0;window.plays=0
 window.Audio=class {constructor(){window.latest=this} play(){return ++plays===1?Promise.reject(new DOMException("blocked","NotAllowedError")):Promise.resolve()} pause(){} removeAttribute(){}}
 const tr=window.tr={stop(){stops++}},stream={getTracks:()=>[tr],getAudioTracks:()=>[tr]}
 navigator.mediaDevices.getUserMedia=async()=>stream
 window.RTCPeerConnection=class {
   addTrack(){} close(){} createDataChannel(){return window.ch={readyState:'open',send:s=>sent.push(JSON.parse(s)),close(){}}}
   async createOffer(){return {sdp:'v=0\r\nm=audio 9',type:'offer'}} async setLocalDescription(){}
   async setRemoteDescription(){this.ontrack({streams:[stream]});ch.onopen()}
 }
 window.complete=output=>ch.onmessage({data:JSON.stringify({type:'response.done',response:{status:'completed',output}})})
 })
 await page.route('**/*',async r=>{
 let u=new URL(r.request().url())
 if(u.pathname==='/')return r.fulfill({contentType:'text/html',body:renderPersonalAgentMobileAppHtml({
   agent:{name:"Mira",id:"DAexample",roleTitle:"Günlük planlama asistanı"},initialData:{turns:[],approvals:[],mail:{items:[]}},
   mobileUi:{templateId:"orb-ses",surfaceTheme:theme,greeting:"Bugün nereden başlayalım?"}})})
 calls.push(u.pathname)
 if(u.pathname.endsWith('/voice'))return r.fulfill({json:{provider:'openai-realtime',sdp:'v=0\r\nm=audio 9'}})
 if(u.pathname.endsWith('/audio'))chunks.push(r.request().postDataJSON().text)
 if(u.pathname.endsWith('/audio'))return r.fulfill({json:{mimeType:'audio/mpeg',audio:'AAAA'}})
 if(u.pathname.endsWith('/speak'))return r.fulfill({json:{reply:'İlk toplantın saat onda.',home:{mail:{items:[],secret:'PRIVATE'},turns:[{role:'user',text:r.request().postDataJSON().message},{role:'dot',text:answer}]}}})
 return r.abort()
 })
 await page.goto('https://example.test/')
 const check=async()=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth && document.querySelector('#composerForm').getBoundingClientRect().bottom<=innerHeight+1))
 await check()
 await page.click('#liveVoiceBtn');await page.waitForSelector('#resumeVoice');await check();assert.equal(await page.evaluate(()=>sent[0]?.response?.tool_choice),'none')
 await page.click('#resumeVoice');await page.waitForSelector('#resumeVoice',{state:'hidden'})
 await page.click('#liveMuteBtn');assert(!await page.evaluate(()=>tr.enabled)); await page.click('#liveMuteBtn')
 await page.evaluate(()=>{complete([]);complete([{type:'function_call',call_id:'c',name:'agent_command',arguments:JSON.stringify({message:'Bugün hangi toplantılarım var?'})}])})
 await page.waitForFunction(()=>sent.length>=3)
 assert(!(await page.evaluate(()=>JSON.stringify(sent))).includes('PRIVATE'));await check()

 await page.click('#liveStopBtn');assert.equal(await page.evaluate(()=>stops),1)
 await page.click('.persona-listen');await page.waitForFunction(()=>plays===3);
 await page.evaluate(()=>latest.onended())
 await page.waitForFunction(()=>plays===4)
 assert.equal(chunks.join(" ").trim(),answer.trim())
 assert(chunks.every(x=>x.length<=1200))
 await page.click('#readStop')
 await page.fill('#promptInput','Yarın için bir plan düşünelim');await page.click('#sendBtn');await page.waitForFunction(()=>document.querySelector('.oti-line.user')?.textContent.startsWith('Yarın')&&document.querySelector('.persona-listen'))
 assert.equal(calls.filter(p=>p.endsWith('/speak')).length,2)
 assert.deepEqual(errors,[]);console.log('ok',w,h);await page.close()
}
}finally{await browser.close()}
