"""Dot call lifecycle in Chromium with local, deterministic voice and web fixtures."""
from browser_support import BASE_URL, ROOT, setup, sync_playwright
from playwright.sync_api import expect
import re

version = re.search(r'const VERSION="([^"]+)"', (ROOT/"index.html").read_text())[1]
fixture = (ROOT/"tools/acceptance/v6280-fixture.js").read_text().replace("6.28.0", version)
fixture += """
window.voiceQA = {recorders:[], spoken:[], calls:[], visits:[], searches:[]};
window.SpeechRecognition = class {
 start() {voiceQA.recorders.push(this);this.onstart()}
 abort(){this.aborted=true;this.onend()}
 emit(text){const result=[{transcript:text}];result.isFinal=true;this.onresult({results:[result]});this.onend()}
};
window.SpeechSynthesisUtterance=class {constructor(text){this.text=text}};
Object.defineProperty(window,'speechSynthesis',{value:{
 getVoices:()=>[],addEventListener(){},cancel(){},speak(u){voiceQA.spoken.push(u.text);voiceQA.current=u;}
}});
const fakeFetch=window.fetch;
window.fetch=async (input,options={})=>{
 const path=new URL(input,location.href).pathname;
 if(path==='/api/ai/copilot')voiceQA.calls.push(JSON.parse(options.body));
 if(path==='/api/explorer/live'){
  const {url}=JSON.parse(options.body);voiceQA.visits.push(url);
  return Response.json({page:{html:'<h1>Deneme</h1>',title:'Deneme',finalUrl:url}});
 }
 if(path==='/api/research/web'){
  voiceQA.searches.push(JSON.parse(options.body).query);
  return Response.json({sources:[{title:'Örnek kaynak',url:'https://example.org',snippet:'Bir sonuç'}]});
 }
 return fakeFetch(input,options)
};
"""

def run(engine,width,height):
    browser,page=setup(engine,width)
    errors=[]
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.set_viewport_size({"width":width,"height":height})
    page.set_default_timeout(8000)
    page.route("**/config.js",lambda r:r.fulfill(content_type="application/javascript",body=fixture))
    page.goto(BASE_URL+"/#ana", wait_until="domcontentloaded")
    page.add_style_tag(content="#qa-controls{display:none!important}")
    button=lambda label:page.get_by_role("button",name=label,exact=True)
    call=page.locator("dialog.dot-focus-call")
    launch=page.locator("#dot-controls .gm-dot-trigger")
    emit=lambda text:page.evaluate("text=>voiceQA.recorders.at(-1).emit(text)",text)
    try:
        expect(launch).to_be_visible()
        expect(call).to_have_count(0)
        page.evaluate("GM_WORKSPACE_QA.open()")
        page.wait_for_function("window.__gmStudio?.acikUygulama")
        launch.click()
        expect(call).to_be_visible()
        assert page.evaluate("!voiceQA.recorders.length && !voiceQA.spoken.length")
        button("Konuş").click()
        expect(call).to_contain_text("Dinliyorum")
        emit("Önizlemeyi aç")
        expect(page.locator("#studio-tab-preview")).to_have_attribute("aria-selected","true")
        page.wait_for_function("voiceQA.spoken.length===1")
        launch.click()
        button("Söz al").click()
        page.evaluate("voiceQA.current.onend()")
        page.wait_for_function("voiceQA.recorders.length===2")
        page.evaluate("voiceQA.recorders.at(-1).emit(voiceQA.spoken[0])")
        page.wait_for_function("voiceQA.recorders.length===3")
        assert page.evaluate("!voiceQA.calls.length && voiceQA.spoken.length===1")
        emit("Google'a gir")
        page.wait_for_function("voiceQA.visits.length===1 && voiceQA.spoken.length===2")
        assert page.evaluate("voiceQA.visits[0]==='https://www.google.com/'")
        expect(page.locator("#studio-tab-web")).to_have_attribute("aria-selected","true")
        page.evaluate("voiceQA.current.onend()")
        page.wait_for_function("voiceQA.recorders.length===4")
        emit("Webde ara kafe tasarımı")
        page.wait_for_function("voiceQA.searches.length===1 && voiceQA.spoken.length===3")
        launch.click()
        expect(call.locator('a[href^="https://example.org"]')).to_be_visible()
        page.evaluate("voiceQA.current.onend()")
        page.wait_for_function("voiceQA.recorders.length===5")
        button("Mikrofonu kapat").click()
        emit("Yanlışlıkla gelen komut")
        button("Yazarak devam et").click()
        field=call.get_by_role("textbox",name="Dot’a mesaj")
        field.fill("Son isteğimi hatırlıyor musun?")
        button("Mesajı gönder").click()
        expect(call).to_contain_text("Mesajın konuşmaya eklendi")
        page.wait_for_function("!!document.querySelector('.dot-conversation[data-phase=idle]')")
        assert page.evaluate("voiceQA.calls.length===1 && voiceQA.spoken.length===3 && voiceQA.calls[0].messages.some(m=>m.content==='Webde ara kafe tasarımı')")
        button("Konuş").click()
        page.evaluate("voiceQA.recorders.at(-1).onerror({error:'not-allowed'})")
        expect(call).to_contain_text("Mikrofon izni verilmedi")
        button("Konuş").click()
        button("Çalışmayı göster").click()
        button("Görüşmeyi bitir").click()
        emit("Önizlemeyi aç")
        page.wait_for_timeout(600)
        assert page.evaluate("voiceQA.recorders.at(-1).aborted && voiceQA.spoken.length===3 && document.documentElement.scrollWidth<=innerWidth")
        launch.click()
        expect(call).to_contain_text("Son isteğimi hatırlıyor musun?")
        assert not errors, errors
        print(width, "Dot passed", flush=True)
    finally:
        browser.close()

with sync_playwright() as engine:
    for dims in [(1194,834),(834,1194),(390,844),(1440,900)]:
        run(engine,*dims)
