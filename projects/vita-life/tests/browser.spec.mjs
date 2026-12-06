// Run with a locally installed Playwright test runner.
// npx playwright test projects/vita-life/tests/browser.spec.mjs
// Static prototype only: external network is blocked; no provider costs or personal data.
import {test,expect} from '@playwright/test';
import {readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
const html=await readFile(new URL('../index.html',import.meta.url),'utf8');
let server,base;
test.beforeAll(async()=>{
 server=createServer((req,res)=>{
  if(req.url==='/'||req.url==='/index.html'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});res.end(html)}
  else if(req.url==='/api/vita/vision/status'){res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify({ready:false,localOnly:true,remaining:0}))}
  else{res.writeHead(404);res.end()}
 });
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve)});
 base='http://127.0.0.1:'+server.address().port;
});
test.afterAll(async()=>{if(server)await new Promise(resolve=>server.close(resolve))});
const pages=['home','call','chat','stories','life','explore','motion','router','quality','research','agenda','mail','connect','studio'];
const viewports=[{name:'desktop',width:1440,height:900},{name:'iPhone',width:390,height:844},{name:'Android',width:360,height:800}];
for(const viewport of viewports){
 test.describe(viewport.name,()=>{
  test.use({viewport:{width:viewport.width,height:viewport.height},reducedMotion:'reduce'});
  test('intro, navigation and layout',async({page})=>{
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.route('**/*',r=>r.request().url().startsWith(base+'/')?r.continue():r.abort());
   await page.goto(base);
   await expect(page.locator('#vin')).toBeVisible();
   await page.locator('#vin-next').click();
   await expect(page.locator('#vin-title')).toContainText('Dünyaya');
   await page.locator('#vin-skip').click();
   await expect(page.locator('#vin')).not.toBeVisible();
   await expect(page.locator('#home')).toBeVisible();
   for(const id of pages){
    // Navigate through the same dispatcher used by real menu buttons.
    await page.evaluate(id=>window.go(id),id);
    await expect(page.locator('#'+id)).toBeVisible();
    await expect(page.locator('.page.active')).toHaveCount(1);
    const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2);
    expect(overflow,id+' horizontal overflow').toBe(false);
   }
   await page.evaluate(()=>window.go('home'));
   await page.locator('#vin-replay').click();
   await expect(page.locator('#vin')).toBeVisible();
   await page.keyboard.press('Escape');
   await expect(page.locator('#vin')).not.toBeVisible();
   await page.reload();
   await expect(page.locator('#vin')).not.toBeVisible();
   expect(errors).toEqual([]);
  });
  test('onboarding and privacy controls',async({page})=>{
   await page.route('**/*',r=>r.request().url().startsWith(base+'/')?r.continue():r.abort());
   await page.addInitScript(()=>localStorage.setItem('vita-intro-seen-v1','1'));
   await page.goto(base);
   await page.locator('#vl-profile').click();
   await expect(page.locator('#vl-welcome')).toBeVisible();
   await expect(page.locator('#vl-welcome-start')).toBeDisabled();
   await page.locator('#vl-adult').check();
   await page.locator('#vl-welcome-start').click();
   await expect(page.locator('#studio')).toBeVisible();
   await page.locator('#choices button').last().click();
   await page.locator('#styles button').filter({hasText:'Enerjik'}).click();
   await expect(page.locator('#vl-personality-title')).toHaveText('Enerjik');
   await expect(page.locator('#vl-personality-copy')).toContainText('İlk adımı');
   await page.locator('#styles button').filter({hasText:'Sakin'}).click();
   await expect(page.locator('#vl-personality-copy')).toContainText('Acele etmeden');
   await page.locator('#saveCharacter').click();
   await expect(page.locator('#home')).toBeVisible();
   await expect(page.locator('#home .who').first()).toHaveText('Arda');
   await page.evaluate(()=>window.go('explore'));
   await expect(page.locator('#vex-camera-state')).toHaveText('Kamera kapalı');
   await expect(page.locator('#vex-gps-state')).toHaveText('Konum kapalı');
   await expect(page.locator('#vwv-analyze')).toBeDisabled();
   await page.locator('#vwv-check').click();
   await expect(page.locator('#vwv-state')).toContainText('yapılandırılmadı');
   await expect(page.locator('#vwv-analyze')).toBeDisabled();
  });
 });
}

test('corrupt preferences and programmatic navigation cleanup',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',r=>r.request().url().startsWith(base+'/')?r.continue():r.abort());
 await page.addInitScript(()=>{
  localStorage.setItem('vita-intro-seen-v1','1');
  localStorage.setItem('vita-person','invalid');
  localStorage.setItem('vita-style','invalid');
  localStorage.setItem('vita-tasks','{bad json');
  window.__vitaStops=0;
  Object.defineProperty(navigator,'geolocation',{configurable:true,value:{
   watchPosition(success){queueMicrotask(()=>success({coords:{latitude:41,longitude:29,accuracy:5},timestamp:Date.now()}));return 42},
   clearWatch(id){if(id===42)window.__vitaStops++}
  }});
 });
 await page.goto(base);
 await expect(page.locator('#home')).toBeVisible();
 await expect(page.locator('#home .who').first()).toHaveText('Elif');
 await page.evaluate(()=>window.go('explore'));
 await page.locator('#vex-gps-on').click();
 await expect(page.locator('#vex-gps-state')).toContainText('GPS açık');
 await page.locator('#vwv-question').fill('Test question');
 await page.evaluate(()=>window.go('home'));
 await expect(page.locator('#vex-gps-state')).toHaveText('Konum kapalı');
 await expect(page.locator('#vwv-question')).toHaveValue('');
 expect(await page.evaluate(()=>window.__vitaStops)).toBe(1);
 await page.evaluate(()=>window.go('vin'));
 await expect(page.locator('#home')).toBeVisible();
 expect(errors).toEqual([]);
});

test('synthetic expression playback, interruption and page cleanup',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.emulateMedia({reducedMotion:'no-preference'});
 await page.route('**/*',r=>r.request().url().startsWith(base+'/')?r.continue():r.abort());
 await page.addInitScript(()=>localStorage.setItem('vita-intro-seen-v1','1'));
 await page.goto(base);
 await page.evaluate(()=>window.go('motion'));
 await page.locator('[data-vmo-phase="speaking"]').click();
 await expect(page.locator('#vmo-expression-state')).toContainText('sessiz simülasyon');
 await expect.poll(async()=>Number(await page.locator('#vmo-jaw').getAttribute('ry')),{timeout:2000}).toBeGreaterThan(0);
 await page.locator('#vmo-expression-stop').click();
 await expect(page.locator('#vmo-expression-state')).toHaveText('İfade kesildi');
 await expect(page.locator('#vmo-jaw')).toHaveAttribute('ry','0');
 await page.locator('[data-vmo-phase="listening"]').click();
 await page.evaluate(()=>window.go('home'));
 await expect(page.locator('#vmo-expression-stop')).toBeDisabled();
 await expect(page.locator('[data-vmo-phase="listening"]')).toHaveAttribute('aria-pressed','false');
 await expect(page.locator('#vmo-jaw')).toHaveAttribute('ry','0');
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.evaluate(()=>window.go('motion'));
 await page.locator('[data-vmo-phase="speaking"]').click();
 await expect(page.locator('#vmo-expression-state')).toContainText('hareket azaltma açık');
 await expect(page.locator('#vmo-jaw')).toHaveAttribute('ry','0');
 expect(errors).toEqual([]);
});

test('call screen 3D mode and cleanup',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.emulateMedia({reducedMotion:'no-preference'});
 await page.route('**/*',r=>r.request().url().startsWith(base+'/')?r.continue():r.abort());
 await page.addInitScript(()=>localStorage.setItem('vita-intro-seen-v1','1'));
 await page.goto(base);
 await page.evaluate(()=>window.go('call'));
 await expect(page.locator('#vcall-canvas')).toBeHidden();
 await page.locator('#vcall-3d').click();
 await expect(page.locator('#vcall-canvas')).toBeVisible();
 await expect(page.locator('#vcall-3d')).toHaveAttribute('aria-pressed','true');
 expect(await page.locator('#vcall-canvas').evaluate(c=>c.getContext('2d').getImageData(0,0,c.width,c.height).data.some((v,i)=>i%4===3&&v>0))).toBe(true);
 await page.locator('#vcall-demo').click();
 await expect(page.locator('#vcall-stop')).toBeEnabled();
 await page.locator('#vcall-stop').click();
 await expect(page.locator('#vcall-stop')).toBeDisabled();
 await page.locator('#vcall-demo').click();
 await page.evaluate(()=>window.go('home'));
 await expect(page.locator('#vcall-stop')).toBeDisabled();
 await page.evaluate(()=>window.go('call'));
 await expect(page.locator('#vcall-portrait')).toHaveAttribute('aria-pressed','true');
 await expect(page.locator('#vcall-canvas')).toBeHidden();
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.locator('#vcall-3d').click();
 await page.locator('#vcall-demo').click();
 await expect(page.locator('#vcall-state')).toContainText('hareket azaltma açık');
 await expect(page.locator('#vcall-stop')).toBeDisabled();
 expect(errors).toEqual([]);
});

test('call preview uses the same verified 3D renderer',async()=>{
 const source=await readFile(new URL('../client/avatar-3d.mjs',import.meta.url),'utf8');
 expect(html).toContain(source.replace(/export \{mesh,rotate,project,scene,polygons,paintAvatar\};\s*$/,''));
});

test('local speech events accompany 3D motion and cancel on leaving',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.emulateMedia({reducedMotion:'no-preference'});
 await page.route('**/*',r=>r.request().url().startsWith(base+'/')?r.continue():r.abort());
 await page.addInitScript(()=>{
  localStorage.setItem('vita-intro-seen-v1','1');
  window.__vitaSpeech={current:null,cancels:0,voices:[{localService:true,lang:'tr-TR'}]};
  Object.defineProperty(window,'SpeechSynthesisUtterance',{configurable:true,value:class {constructor(text){this.text=text}}});
  Object.defineProperty(window,'speechSynthesis',{configurable:true,value:{getVoices:()=>window.__vitaSpeech.voices,speak(u){window.__vitaSpeech.current=u;u.onstart()},cancel(){window.__vitaSpeech.cancels++}}});
 });
 await page.goto(base);
 await page.evaluate(()=>window.go('call'));
 await page.locator('#vcall-3d').click();
 await page.locator('#speak').click();
 await expect(page.locator('#callStatus')).toHaveText('Yerel örnek ses');
 await expect(page.locator('#vcall-state')).toContainText('örnek sese eşlik');
 await expect(page.locator('#vcall-stop')).toBeEnabled();
 await page.evaluate(()=>window.__vitaSpeech.current.onboundary({charIndex:0}));
 await page.locator('#mute').click();
 await expect(page.locator('#vcall-stop')).toBeDisabled();
 expect(await page.evaluate(()=>window.__vitaSpeech.cancels)).toBe(1);
 await page.locator('#mute').click();
 await page.locator('#speak').click();
 await page.evaluate(()=>window.go('home'));
 expect(await page.evaluate(()=>window.__vitaSpeech.cancels)).toBe(2);
 await page.evaluate(()=>window.__vitaSpeech.current.onstart());
 await page.evaluate(()=>window.go('call'));
 await expect(page.locator('#callStatus')).toHaveText('Hazır');
 await page.evaluate(()=>{window.__vitaSpeech.voices=[{localService:false,lang:'tr-TR'}]});
 await page.locator('#speak').click();
 await expect(page.locator('#toast')).toContainText('Yerel Türkçe ses bulunamadı');
 expect(errors).toEqual([]);
});
test('embedded speech lifecycle matches standalone module',async()=>{
 const source=await readFile(new URL('../client/sample-speech.mjs',import.meta.url),'utf8');
 expect(html).toContain(source.replace(/export \{createSampleSpeech\};\s*$/,''));
});

test('live call preflight is visible but disabled without provider',async({page})=>{
 const errors=[];let micCalls=0;page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',r=>r.request().url().startsWith(base+'/')?r.continue():r.abort());
 await page.addInitScript(()=>{localStorage.setItem('vita-intro-seen-v1','1');window.__micCalls=0;if(navigator.mediaDevices)Object.defineProperty(navigator.mediaDevices,'getUserMedia',{value:()=>{window.__micCalls++;throw Error('unexpected mic')}})});
 await page.goto(base);await page.evaluate(()=>window.go('call'));
 await expect(page.locator('#vcall-live-title')).toBeVisible();
 await expect(page.locator('#vcall-live-start')).toBeDisabled();
 await expect(page.locator('#vcall-live-consent')).toBeDisabled();
 await page.locator('#vcall-live-duration').selectOption('5');
 await expect(page.locator('#vcall-live-price')).toContainText('Sağlayıcı etkin değil');
 await expect(page.locator('#vcall-live-start')).toBeDisabled();
 micCalls=await page.evaluate(()=>window.__micCalls);expect(micCalls).toBe(0);expect(errors).toEqual([]);
});
