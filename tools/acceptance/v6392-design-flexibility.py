"""Actual gallery/editor browser regression. No live account or model calls.
BROWSER_LIB=/absolute/pinned-react-18.3.1 CHROMIUM=/usr/bin/chromium python tools/acceptance/v6392-design-flexibility.py
"""
from pathlib import Path
import json
import os
import re
import shutil
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[2]
VENDOR = Path(os.environ["BROWSER_LIB"])
ORIGIN = "http://127.0.0.1:8792"
SOURCE = (ROOT / "index.html").read_text()
PROJECT = '''<!doctype html><html lang="tr"><head><style>body{margin:24px;background:#202227;color:white;font:18px system-ui}button{font:inherit}#card{display:flex;align-items:center;gap:16px;width:260px;height:120px;padding:20px;border:3px solid #8a94aa;background:#343a46;color:white;box-shadow:0 8px 24px rgba(0,0,0,.3);border-radius:20px}button:focus-visible{outline:3px solid #b3e7fa;outline-offset:4px}svg{width:40px;height:40px;flex:none}#outside{margin-top:30px}</style></head><body><main><button id="card" aria-label="Örnek kart"><svg id="sample-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12h18M12 3v18" stroke="currentColor" stroke-width="2"/></svg><span>Örnek kart</span></button><button id="outside">Diğer eylem</button></main></body></html>'''
MOUNT = '''
const qa={command:{current:null},state:{current:null},saved:null};window.qa=qa;
function QAView(){
 const editor=location.hash==="#editor";
 const project={id:"qa-flexibility",title:"Tasarım testi",html:localStorage.getItem("qa-design-document")||QA_PROJECT};
 return html`<main class="work-shell qa-host">${editor?html`<${DesignScene} project=${project} resolve=${x=>x} taskPreview=${x=>x} save=${result=>{qa.saved=result;localStorage.setItem("qa-design-document",result)}} close=${()=>{}} aiBody=${()=>({})} spent=${()=>{}} failAuth=${()=>{}} account="qa-user" autoModel=${false} focusControls=${{}} commandRef=${qa.command} stateRef=${qa.state} report=${()=>{}}/>`:html`<${TemplatesPage} onUse=${()=>{}} canAdapt=${false} go=${()=>{}}/>`}</main>`;
}
ReactDOM.createRoot(document.getElementById("root")).render(html`<${QAView}/>`);
'''.replace("QA_PROJECT", json.dumps(PROJECT))
PAGE = SOURCE.replace('ReactDOM.createRoot(document.getElementById("root")).render(html`<${App}/>`);', MOUNT)
assert MOUNT in PAGE, "The actual App mount must be replaced with the gallery/editor fixture."
PAGE = PAGE.replace("</head>","<style>.qa-host{width:100%;height:100vh;overflow:auto;display:block;padding:12px}.qa-host>.studio-scene{height:calc(100vh - 24px);width:100%}.qa-host .tpl-catalog{max-width:1200px;margin:auto}</style></head>")

with sync_playwright() as play:
    browser=play.chromium.launch(executable_path=os.environ.get("CHROMIUM") or shutil.which("chromium"),args=["--no-sandbox"])
    report=[]
    for width in [1440,390]:
        context=browser.new_context(viewport={"width":width,"height":950},has_touch=width==390,reduced_motion="reduce")
        api_entries=[{"name":"Yalın tasarım","instruction":"Çizgi kullanma; güncel istekle değişebilir.","personal":True}]
        def route_request(route):
            from urllib.parse import urlparse, unquote
            url=urlparse(route.request.url)
            if url.hostname=="unpkg.com": return route.fulfill(path=VENDOR / Path(url.path).name,content_type="application/javascript")
            if not route.request.url.startswith(ORIGIN): return route.abort()
            if url.path=="/": return route.fulfill(body=PAGE,content_type="text/html")
            if url.path=="/config.js": return route.fulfill(body='window.GMS_CONFIG={api:'+json.dumps(ORIGIN)+'};',content_type="application/javascript")
            if url.path.startswith("/api/"):
                if url.path=="/api/design-skills": return route.fulfill(json={"skills":api_entries})
                if url.path.startswith("/api/design-skills/"):
                    old=unquote(url.path.rsplit("/",1)[-1])
                    if route.request.method=="DELETE":
                        api_entries[:]=[x for x in api_entries if x["name"]!=old]
                        return route.fulfill(json={"ok":True,"name":old})
                    if route.request.method=="PUT":
                        new={**route.request.post_data_json,"personal":True}
                        api_entries[:]=[x for x in api_entries if x["name"]!=old]+[new]
                        return route.fulfill(json={"skill":new})
                return route.fulfill(json={})
            file=ROOT / url.path.lstrip("/")
            if not file.is_file() or url.path=="/sw.js":return route.fulfill(status=404,body="")
            return route.fulfill(path=file)
        context.route("**/*",route_request)
        page=context.new_page();page.set_default_timeout(12000);errors=[]
        page.on("pageerror",lambda error:errors.append(str(error)))
        page.on("dialog",lambda dialog:dialog.accept())
        page.goto(ORIGIN+"/#sablonlar",wait_until="domcontentloaded")
        tile=page.locator(".tpl-group .gallery-tile").first
        expect(tile).to_be_visible()
        border=lambda node:node.evaluate("el=>({border:getComputedStyle(el).borderTopWidth,shadow:getComputedStyle(el).boxShadow,background:getComputedStyle(el).backgroundColor})")
        assert border(tile)["border"]=="0px",border(tile)
        shots=tile.locator(".tpl-web-shot,.tpl-phone-shot")
        expect(shots.first).to_be_visible()
        assert all(s["border"]=="0px" for s in shots.evaluate_all("els=>els.map(el=>({border:getComputedStyle(el).borderTopWidth}))"))
        tile.hover();assert border(tile)["border"]=="0px" and border(tile)["shadow"]=="none",border(tile)
        page.get_by_label("Görsel çerçevesi",exact=True).select_option("line")
        assert border(tile)["border"]=="1px",border(tile)
        assert border(shots.first)["border"]=="1px",border(shots.first)
        page.get_by_label("Görsel yüzeyi",exact=True).select_option("flat")
        assert tile.locator(".gallery-art").evaluate("el=>getComputedStyle(el,'::after').opacity")=="0"
        page.get_by_label("İkon zemini",exact=True).select_option("outline")
        page.get_by_role("button",name="Görünümü kaydet",exact=True).click()
        expect(page.get_by_role("status").filter(has_text="Görünüm bu cihazda kaydedildi.")).to_be_visible()
        page.reload(wait_until="domcontentloaded")
        expect(page.get_by_label("Görsel çerçevesi",exact=True)).to_have_value("line")
        expect(page.get_by_label("Görsel yüzeyi",exact=True)).to_have_value("flat")
        expect(page.get_by_label("İkon zemini",exact=True)).to_have_value("outline")
        page.get_by_label("Görsel çerçevesi",exact=True).select_option("none")
        page.get_by_label("Görsel yüzeyi",exact=True).select_option("gloss")
        tile=page.locator(".tpl-group .gallery-tile").first
        tile.focus();page.keyboard.press("Tab");page.keyboard.press("Shift+Tab")
        assert tile.evaluate("el=>getComputedStyle(el).outlineStyle")!="none"
        assert tile.locator(".gallery-art").evaluate("el=>Number(getComputedStyle(el,'::after').opacity)")>0
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
        page.goto(ORIGIN+"/#editor",wait_until="domcontentloaded")
        canvas=page.frame_locator('iframe[title="Tasarım tuvali"]')
        card=canvas.get_by_role("button",name="Örnek kart",exact=True)
        expect(card).to_be_visible()
        card.click(position={"x":230,"y":90})
        expect(page.locator(".ds-target code")).to_have_text("button")
        if width<821: page.get_by_role("button",name="Tasarım özellikleri",exact=True).click()
        page.get_by_role("button",name="Çerçevesiz",exact=True).click()
        expect(card).to_have_css("border-top-width","0px")
        expect(card).to_have_css("box-shadow","none")
        expect(card).to_have_css("background-color","rgba(0, 0, 0, 0)")
        page.get_by_role("button",name="Seçime uygula",exact=True).click()
        expect(page.locator(".ds-status")).to_contain_text("Seçime uygulandı")
        page.get_by_role("button",name="Taslağa kaydet",exact=True).click()
        page.wait_for_function("qa.saved && qa.saved.includes('borderWidth')")
        saved=page.evaluate("qa.saved")
        assert '"borderWidth":0' in saved and '"borderStyle":"none"' in saved and '"boxShadow":"none"' in saved
        page.reload(wait_until="domcontentloaded")
        canvas=page.frame_locator('iframe[title="Tasarım tuvali"]');card=canvas.get_by_role("button",name="Örnek kart",exact=True)
        expect(card).to_have_css("border-top-width","0px");expect(card).to_have_css("background-color","rgba(0, 0, 0, 0)")
        card.click(position={"x":230,"y":90})
        if width<821:page.get_by_role("button",name="Tasarım özellikleri",exact=True).click()
        page.get_by_label("Çizgi kalınlığı",exact=True).fill("2")
        page.get_by_label("Çizgi biçimi",exact=True).select_option("solid")
        page.get_by_label("Gölge",exact=True).select_option("0 8px 24px rgba(0, 0, 0, 0.16)")
        page.get_by_role("button",name="Seçime uygula",exact=True).click()
        expect(page.locator(".ds-status")).to_contain_text("Seçime uygulandı")
        expect(card).to_have_css("border-top-width","2px")
        assert card.evaluate("el=>getComputedStyle(el).boxShadow")!="none"
        page.get_by_role("button",name="Taslağa kaydet",exact=True).click()
        page.wait_for_function("qa.saved && qa.saved.includes('borderWidth\\\":2')")
        if width<821:page.get_by_role("button",name="Araçları kapat",exact=True).click()
        canvas.locator("#sample-icon").click()
        expect(page.locator(".ds-target code")).to_have_text("svg")
        assert card.evaluate("el=>el.tagName")=="BUTTON"
        if width<821:page.get_by_role("button",name="Tasarım özellikleri",exact=True).click()
        # Personal recipe changes use explicit update/delete actions, not applying visuals silently.
        page.get_by_role("button",name="İçerik",exact=True).click()
        page.get_by_text("Tasarım talimatlarım",exact=True).click()
        page.get_by_role("button",name="Düzenle",exact=True).click()
        page.get_by_label("Yeni beceri adı",exact=True).fill("Yeni yalın stil")
        page.get_by_label("Beceri talimatı",exact=True).fill("İnce çizgi istenirse kullan, aksi halde çerçevesiz.")
        page.get_by_role("button",name="Değişiklikleri kaydet",exact=True).click()
        expect(page.locator(".ds-saved-instruction strong")).to_have_text("Yeni yalın stil")
        page.get_by_role("button",name="Kaldır",exact=True).click()
        expect(page.locator(".ds-saved-instruction")).to_have_count(0)
        close=page.get_by_role("button",name="Araçları kapat",exact=True)
        # Appearance skins are active in production. Exercise both actual root
        # appearances and both close controls, including legacy btn + plain usage.
        for appearance in ["light","dark"]:
            page.evaluate("value=>GitmappAppearance.setPreference(value)",appearance)
            expect(page.locator("html")).to_have_attribute("data-appearance",appearance)
            for control in [close,page.get_by_role("button",name="Sahneyi kapat",exact=True)]:
                for legacy_class in [False,True]:
                    control.evaluate("(el, legacy)=>el.classList.toggle('btn',legacy)",legacy_class)
                    page.mouse.move(0,0)
                    expect(control).to_have_css("border-top-width","0px")
                    expect(control).to_have_css("background-color","rgba(0, 0, 0, 0)")
                    expect(control).to_have_css("box-shadow","none")
                    control.hover()
                    expect(control).to_have_css("border-top-width","0px")
                    expect(control).to_have_css("background-color","rgba(0, 0, 0, 0)")
                    expect(control).to_have_css("box-shadow","none")
                control.evaluate("el=>el.classList.remove('btn')")
        assert close.evaluate("el=>el.tagName")=="BUTTON"
        close.focus();page.keyboard.press("Tab");page.keyboard.press("Shift+Tab")
        assert close.evaluate("el=>getComputedStyle(el).outlineStyle")!="none"
        assert not errors,errors
        report.append({"width":width,"gallery":"frame/finish/save/reload/focus passed","editor":"frameless/save/reload/reframe/shadow/svg/recipe-edit-delete passed","errors":errors})
        context.close()
    browser.close()
    print(json.dumps(report,ensure_ascii=False,indent=2))
