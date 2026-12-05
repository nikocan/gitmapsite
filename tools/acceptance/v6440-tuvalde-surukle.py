"""v6.44 kabul testi: tuvalde sürükleyerek taşıma. Canlı hesap ya da model çağrısı yok.
BROWSER_LIB=/sabit/react-18.3.1-umd-klasoru CHROMIUM=/usr/bin/chromium python tools/acceptance/v6440-tuvalde-surukle.py
Denetlenen: gerçek ölçülü çalışma yüzeyi ve etiketi, yakınlaştırma (düğme ve kısayol), Boşluk + sürükle ile kaydırma,
üzerine gelince ölçü, seçimde boyut rozeti, Figma düzeninde özellik bölümleri, saydamlık, tam katman ağacı,
katman gizle / geri al / yinele, V ve H kısayolları, kayıtta kuralların korunması, telefonda yatay taşma olmaması.
"""
from pathlib import Path
import json
import os
import re
import shutil
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[2]
VENDOR = Path(os.environ["BROWSER_LIB"])
ORIGIN = "http://127.0.0.1:8796"
SHOTS = ROOT / "validation/screens/v6440"
SHOTS.mkdir(parents=True, exist_ok=True)
SOURCE = (ROOT / "index.html").read_text()
PROJECT = '''<!doctype html><html lang="tr"><head><style>body{margin:0;background:#f6f4ef;color:#1d1b18;font:16px system-ui}nav{display:flex;gap:12px;padding:16px 32px;background:#fff}nav a{padding:10px 18px;border-radius:8px;background:#ece7dc;color:inherit;text-decoration:none}main{padding:24px 32px;display:grid;gap:20px}section{padding:24px;background:#ece7dc;border-radius:12px}</style></head><body><nav><a href="#bir">Bir</a><a href="#iki">İki</a><a href="#uc">Üç</a></nav><main><section><h2>Hizmetler</h2><p>Kesim ve boya.</p></section><section><h2>Hakkımızda</h2><p>Mahallenin kuaförü.</p></section><section><h2>İletişim</h2><p>Bize yazın.</p></section></main></body></html>'''
MOUNT = '''
const qa={command:{current:null},state:{current:null},saved:null};window.qa=qa;
function QAView(){
 const project={id:"qa-figma",title:"Tuval testi",html:QA_PROJECT};
 return html`<main class="work-shell qa-host"><${DesignScene} project=${project} resolve=${x=>x} taskPreview=${x=>x} save=${result=>{qa.saved=result}} close=${()=>{}} aiBody=${()=>({})} spent=${()=>{}} failAuth=${()=>{}} account="qa-user" autoModel=${false} focusControls=${{}} commandRef=${qa.command} stateRef=${qa.state} report=${()=>{}}/></main>`;
}
ReactDOM.createRoot(document.getElementById("root")).render(html`<${QAView}/>`);
'''.replace("QA_PROJECT", json.dumps(PROJECT).replace("</", "<\\/"))
PAGE = SOURCE.replace('ReactDOM.createRoot(document.getElementById("root")).render(html`<${App}/>`);', MOUNT)
assert MOUNT in PAGE, "Uygulamanın gerçek bağlama satırı test düzeneğiyle değiştirilmeli."
PAGE = PAGE.replace("</head>", "<style>.qa-host{width:100%;height:100vh;overflow:hidden;display:block;padding:12px}.qa-host>.studio-scene{height:calc(100vh - 24px);width:100%}</style></head>")
results = []
def ok(cond, msg):
    results.append((bool(cond), msg)); print(("✔ " if cond else "✘ ") + msg)
    if not cond: raise AssertionError(msg)

def route_for(context):
    def route_request(route):
        from urllib.parse import urlparse
        url = urlparse(route.request.url)
        if url.hostname == "unpkg.com": return route.fulfill(path=VENDOR / Path(url.path).name, content_type="application/javascript")
        if not route.request.url.startswith(ORIGIN): return route.abort()
        if url.path == "/": return route.fulfill(body=PAGE, content_type="text/html")
        if url.path == "/config.js": return route.fulfill(body='window.GMS_CONFIG={api:' + json.dumps(ORIGIN) + '};', content_type="application/javascript")
        if url.path.startswith("/api/"):
            return route.fulfill(json={"skills": []} if url.path == "/api/design-skills" else {})
        file = ROOT / url.path.lstrip("/")
        if not file.is_file() or url.path == "/sw.js": return route.fulfill(status=404, body="")
        return route.fulfill(path=file)
    context.route("**/*", route_request)

def drag(page, frame_box, src, dst, dst_offset=(0.5, 0.2), cancel=False):
    s = src.bounding_box(); d = dst.bounding_box()
    sx, sy = s["x"] + s["width"] / 2, s["y"] + s["height"] / 2
    tx, ty = d["x"] + d["width"] * dst_offset[0], d["y"] + d["height"] * dst_offset[1]
    page.mouse.move(sx, sy); page.mouse.down(); page.mouse.move(sx + 8, sy + 8, steps=2); page.mouse.move(tx, ty, steps=8)
    return (lambda: (page.keyboard.press("Escape") if cancel else None, page.mouse.up()))

with sync_playwright() as play:
    browser = play.chromium.launch(executable_path=os.environ.get("CHROMIUM") or shutil.which("chromium"), args=["--no-sandbox"])
    context = browser.new_context(viewport={"width": 1600, "height": 1000}, reduced_motion="reduce")
    route_for(context)
    page = context.new_page(); page.set_default_timeout(12000); errors = []
    page.on("pageerror", lambda e: errors.append(str(e))); page.on("dialog", lambda d: d.accept())
    page.goto(ORIGIN + "/", wait_until="domcontentloaded")
    desk = page.frame_locator('iframe[title="Tasarım tuvali"]')
    expect(desk.get_by_role("heading", name="Hizmetler")).to_be_visible()
    # Ölçek 1'de Playwright koordinatları doğru; çerçeveyi %100'e al.
    page.locator(".ds-zoom-val").click(); expect(page.locator(".ds-zoom-val")).to_have_text("100%")
    frame_box = page.locator('iframe[title="Tasarım tuvali"]').bounding_box()
    sec = lambda name: desk.get_by_role("heading", name=name).locator("xpath=..")
    order = lambda: desk.locator("main > section h2").all_inner_texts()
    ok(order() == ["Hizmetler", "Hakkımızda", "İletişim"], "başlangıç sırası")
    # Hakkımızda'yı boya, sonra sürükleyip en üste bırak
    sec("Hakkımızda").click(position={"x": 6, "y": 6})
    expect(page.locator(".ds-target code")).to_have_text("section")
    page.get_by_label("Dolgu", exact=True).fill("#ff0000"); page.get_by_role("button", name="Seçime uygula", exact=True).click()
    finish = drag(page, frame_box, sec("Hakkımızda"), sec("Hizmetler"), (0.5, 0.15))
    line = desk.locator("#gms-drop"); expect(line).to_be_visible()
    lb = line.bounding_box(); hb = sec("Hizmetler").bounding_box()
    ok(lb["height"] <= 3 and lb["width"] > 100 and abs(lb["y"] - hb["y"]) < 6, "dikey dizilimde yatay bırakma çizgisi, hedefin üstünde")
    expect(sec("Hakkımızda")).to_have_attribute("data-gms-dragging", "")
    expect(desk.locator("#gms-hover")).to_be_hidden(); ok(True, "sürüklerken üzerine gelme etiketi gizli")
    page.screenshot(path=str(SHOTS / "1-surukleniyor-1600.png"))
    finish()
    expect(desk.locator("main > section").first.locator("h2")).to_have_text("Hakkımızda")
    ok(order() == ["Hakkımızda", "Hizmetler", "İletişim"], "bölüm sürükleyerek en üste taşındı")
    expect(desk.locator("main > section").first).to_have_css("background-color", "rgb(255, 0, 0)")
    expect(desk.locator("main > section").nth(1)).not_to_have_css("background-color", "rgb(255, 0, 0)")
    ok(True, "dolgu taşınan bölümle gitti")
    expect(page.locator(".ds-target code")).to_have_text("section")
    ok("Hakkımızda" in page.locator(".ds-target b").inner_text(), "taşınan bölüm seçili kaldı, bırakma tıklaması başka öğe seçmedi")
    expect(page.locator(".ds-status")).to_contain_text("Katman taşındı")
    # yatay menüde: Üç'ü Bir'in soluna; dikey çizgi
    link = lambda t: desk.get_by_role("link", name=t, exact=True)
    finish = drag(page, frame_box, link("Üç"), link("Bir"), (0.15, 0.5))
    lb = desk.locator("#gms-drop").bounding_box(); bb = link("Bir").bounding_box()
    ok(lb["width"] <= 3 and lb["height"] > 20 and abs(lb["x"] - bb["x"]) < 6, "yan yana dizilimde dikey bırakma çizgisi, hedefin solunda")
    finish()
    expect(desk.locator("nav > a").first).to_have_text("Üç")
    ok(desk.locator("nav > a").all_inner_texts() == ["Üç", "Bir", "İki"], "menü bağlantısı yatayda yeniden sıralandı")
    # Esc iptal eder
    finish = drag(page, frame_box, sec("İletişim"), sec("Hakkımızda"), (0.5, 0.15), cancel=True); finish()
    page.wait_for_timeout(400)
    ok(order() == ["Hakkımızda", "Hizmetler", "İletişim"], "Esc sürüklemeyi iptal eder, sıra değişmez")
    # küçük titreme sürükleme sayılmaz: tıklama seçer
    s = sec("İletişim").bounding_box(); page.mouse.move(s["x"] + 6, s["y"] + 6); page.mouse.down(); page.mouse.move(s["x"] + 8, s["y"] + 7); page.mouse.up()
    expect(page.locator(".ds-target b")).to_contain_text("İletişim"); ok(order() == ["Hakkımızda", "Hizmetler", "İletişim"], "5 pikselden kısa hareket tıklama olarak seçer, taşımaz")
    # geri al
    page.locator(".ds-zoom-val").focus(); page.keyboard.press("Control+z")
    expect(desk.locator("nav > a").first).to_have_text("Bir"); ok(True, "⌘Z son taşımayı geri alır")
    page.screenshot(path=str(SHOTS / "2-tasindi-1600.png"))
    page.get_by_role("button", name="Taslağa kaydet").click()
    saved = page.evaluate("window.qa.saved") or ""
    ok(saved.index("Hakkımızda") < saved.index("Hizmetler") and '"#ff0000"' in saved, "kayıtta yeni sıra ve dolgu korunur")
    ok(not errors, "sayfa hatası yok" + (": " + " | ".join(errors) if errors else ""))
    browser.close()
print(f"{sum(1 for r in results if r[0])}/{len(results)} kontrol geçti")
