"""v6.40 kabul testi: Figma benzeri tasarım tuvali. Canlı hesap ya da model çağrısı yok.
BROWSER_LIB=/sabit/react-18.3.1-umd-klasoru CHROMIUM=/usr/bin/chromium python tools/acceptance/v6400-figma-canvas.py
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
ORIGIN = "http://127.0.0.1:8794"
SHOTS = ROOT / "validation/screens/v6400"
SHOTS.mkdir(parents=True, exist_ok=True)
SOURCE = (ROOT / "index.html").read_text()
PROJECT = '''<!doctype html><html lang="tr"><head><style>body{margin:0;background:#f6f4ef;color:#1d1b18;font:16px system-ui}header{display:flex;justify-content:space-between;align-items:center;padding:20px 32px;background:#fff}main{padding:32px;display:grid;gap:24px}#card{display:flex;align-items:center;gap:16px;width:260px;height:120px;padding:20px;border:2px solid #d9d4ca;background:#fff;border-radius:16px}section{padding:24px;background:#ece7dc;border-radius:12px}button{font:inherit}</style></head><body><header><strong>Makas Kuaför</strong><nav><a href="#r">Randevu</a></nav></header><main><button id="card" aria-label="Örnek kart"><span>Örnek kart</span></button><section id="hakkinda"><h2>Hakkımızda</h2><p>Mahallenin kuaförü.</p><button id="outside">Diğer eylem</button></section></main></body></html>'''
MOUNT = '''
const qa={command:{current:null},state:{current:null},saved:null};window.qa=qa;
function QAView(){
 const project={id:"qa-figma",title:"Tuval testi",html:QA_PROJECT};
 return html`<main class="work-shell qa-host"><${DesignScene} project=${project} resolve=${x=>x} taskPreview=${x=>x} save=${result=>{qa.saved=result}} close=${()=>{}} aiBody=${()=>({})} spent=${()=>{}} failAuth=${()=>{}} account="qa-user" autoModel=${false} focusControls=${{}} commandRef=${qa.command} stateRef=${qa.state} report=${()=>{}}/></main>`;
}
ReactDOM.createRoot(document.getElementById("root")).render(html`<${QAView}/>`);
'''.replace("QA_PROJECT", json.dumps(PROJECT))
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

with sync_playwright() as play:
    browser = play.chromium.launch(executable_path=os.environ.get("CHROMIUM") or shutil.which("chromium"), args=["--no-sandbox"])
    context = browser.new_context(viewport={"width": 1440, "height": 900}, reduced_motion="reduce")
    route_for(context)
    page = context.new_page(); page.set_default_timeout(12000); errors = []
    page.on("pageerror", lambda e: errors.append(str(e))); page.on("dialog", lambda d: d.accept())
    page.goto(ORIGIN + "/", wait_until="domcontentloaded")
    canvas = page.frame_locator('iframe[title="Tasarım tuvali"]')
    expect(canvas.get_by_role("button", name="Örnek kart", exact=True)).to_be_visible()
    ok(page.locator(".ds-frame").count() == 1, "geniş ekranda tasarım doğrudan çalışma yüzeyiyle açılır")
    page.locator('[title="Tuval ayarları"]').click()
    page.get_by_role("button", name="Masaüstü").click()
    frame = page.locator(".ds-frame")
    expect(frame).to_be_visible()
    ok(page.locator(".ds-frame-label").inner_text() == "Masaüstü · 1280 × 800", "gerçek ölçülü çalışma yüzeyi ve etiketi")
    zoom_text = lambda: int(re.sub(r"\D", "", page.locator(".ds-zoom-val").inner_text()))
    fit = zoom_text(); ok(10 <= fit < 100, f"çalışma yüzeyi alana sığdırıldı (%{fit})")
    page.get_by_role("button", name="Yakınlaştır", exact=True).click()
    ok(zoom_text() > fit, f"+ düğmesi yakınlaştırır (%{zoom_text()})")
    page.locator(".ds-zoom-val").click(); ok(zoom_text() == fit, "yüzdeye dokununca sığdırmaya döner")
    page.locator(".ds-zoom-val").click(); ok(zoom_text() == 100, "bir kez daha dokununca %100")
    scale = page.locator('iframe[title="Tasarım tuvali"]').evaluate("el=>el.style.transform")
    ok(scale == "scale(1)", "çerçeve %100 ölçekte (" + scale + ")")
    page.screenshot(path=str(SHOTS / "1-tuval-masaustu-1440.png"))
    canvas_frame = page.locator('iframe[title="Tasarım tuvali"]').element_handle().content_frame()
    canvas_frame.evaluate("window.__durum = 'korundu'")
    page.locator('[title="Tuval ayarları"]').click(); page.get_by_role("button", name="Tablet").click()
    expect(page.locator(".ds-frame-label")).to_have_text("Tablet · 768 × 1024")
    ok(canvas_frame.evaluate("window.__durum") == "korundu", "cihaz değişince tuval yeniden yüklenmez, sayfa durumu korunur")
    page.locator('[title="Tuval ayarları"]').click(); page.get_by_role("button", name="Masaüstü").click()
    page.locator(".ds-zoom-val").click(); page.locator(".ds-zoom-val").click()
    # üzerine gelince ölçü
    card = canvas.get_by_role("button", name="Örnek kart", exact=True)
    card.hover(); hover = canvas.locator("#gms-hover")
    expect(hover).to_be_visible(); ok(re.search(r"\d+ × \d+", hover.inner_text()) is not None, "üzerine gelince ad ve ölçü: " + hover.inner_text())
    card.click()
    expect(page.locator(".ds-target code")).to_have_text("button")
    badge = canvas.locator("#gms-badge"); expect(badge).to_be_visible()
    ok(re.fullmatch(r"\d+ × \d+", badge.inner_text()) is not None, "seçimde boyut rozeti: " + badge.inner_text())
    dims = page.locator(".ds-dims").inner_text(); ok("G" in dims and "Y" in dims and re.search(r"\d", dims), "özelliklerde genişlik ve yükseklik")
    heads = page.locator(".ds-grp h4").all_text_contents()
    ok(heads[:5] == ["Yerleşim", "Dolgu", "Kenarlık", "Efektler", "Yazı"], "Figma düzeninde bölümler: " + ", ".join(heads))
    page.get_by_label("Saydamlık %", exact=True).fill("50")
    expect(card).to_have_css("opacity", "0.5")
    page.get_by_role("button", name="Seçime uygula", exact=True).click()
    page.screenshot(path=str(SHOTS / "2-secim-ozellikler-1440.png"))
    # katmanlar
    page.get_by_role("button", name="Katmanlar", exact=True).click()
    rows = page.locator(".ds-layer"); expect(rows.first).to_be_visible()
    names = page.locator(".ds-layer-name span").all_inner_texts()
    ok(len(names) >= 6 and "Örnek kart" in names and "Diğer eylem" in names, f"tam katman ağacı ({len(names)} katman)")
    depths = page.locator(".ds-layer").evaluate_all("els=>els.map(el=>+el.getAttribute('aria-level'))")
    ok(max(depths) >= 3, "iç içe katmanlar girintili (en derin seviye " + str(max(depths)) + ")")
    ok(page.locator(".ds-layer.on .ds-layer-name span").inner_text() == "Örnek kart", "seçili öğe ağaçta işaretli")
    other = page.locator(".ds-layer", has=page.locator(".ds-layer-name span", has_text="Diğer eylem"))
    other.hover(); expect(canvas.locator("#gms-hover")).to_be_visible()
    other.get_by_role("button", name="Gizle: Diğer eylem").click()
    outside = canvas.locator("#outside")
    expect(outside).to_have_css("display", "none"); ok(True, "göz simgesi katmanı gizler")
    expect(page.locator(".ds-layer.off")).to_have_count(1)
    page.screenshot(path=str(SHOTS / "3-katmanlar-1440.png"))
    page.locator(".ds-zoom-val").focus()
    page.keyboard.press("Control+z"); expect(outside).not_to_have_css("display", "none"); ok(True, "⌘/Ctrl+Z gizlemeyi geri alır")
    page.keyboard.press("Control+Shift+z"); expect(outside).to_have_css("display", "none"); ok(True, "⇧⌘Z yineler")
    page.get_by_role("button", name="Göster: Diğer eylem").click(); expect(outside).not_to_have_css("display", "none")
    # kısayollar: tuval içindeyken de
    card.click(); page.keyboard.press("h")
    expect(page.get_by_role("button", name="Gezin", exact=True)).to_have_attribute("aria-pressed", "true"); ok(True, "H gezinme moduna geçer (tuvalden)")
    page.keyboard.press("v")
    expect(page.get_by_role("button", name="Öğe seç", exact=True)).to_have_attribute("aria-pressed", "true"); ok(True, "V seçme moduna döner")
    page.keyboard.press("Control+0"); before = zoom_text(); page.keyboard.press("Control+="); ok(zoom_text() > before, "⌘+ tuvalden yakınlaştırır")
    page.keyboard.press("Shift+!"); z = zoom_text(); page.locator(".ds-zoom-val").click()
    ok(z < 100 and zoom_text() == 100, f"⇧1 sığdırır (%{z}; panel açıkken alan daha dar)")
    # boşluk + sürükle
    page.get_by_role("button", name="Yakınlaştır", exact=True).click(); page.get_by_role("button", name="Yakınlaştır", exact=True).click()
    vp = page.locator(".ds-viewport"); start = vp.evaluate("el=>[el.scrollLeft,el.scrollTop]")
    page.locator(".ds-zoom-val").focus(); page.keyboard.down(" ")
    shield = page.locator(".ds-pan-shield"); expect(shield).to_be_visible()
    box = shield.bounding_box(); page.mouse.move(box["x"] + 600, box["y"] + 400); page.mouse.down(); page.mouse.move(box["x"] + 400, box["y"] + 250, steps=5); page.mouse.up()
    page.keyboard.up(" "); end = vp.evaluate("el=>[el.scrollLeft,el.scrollTop]")
    ok(end[0] > start[0] and end[1] > start[1], f"Boşluk + sürükle tuvali kaydırır {start} → {end}")
    expect(shield).to_have_count(0)
    # kayıt
    page.get_by_role("button", name="Taslağa kaydet").click()
    saved = page.evaluate("window.qa.saved") or ""
    ok('"opacity":50' in saved, "saydamlık kuralı kayıtta korunur")
    ok(not errors, "sayfa hatası yok" + (": " + " | ".join(errors) if errors else ""))
    # telefon
    m = browser.new_context(viewport={"width": 390, "height": 844}, has_touch=True, reduced_motion="reduce"); route_for(m)
    mp = m.new_page(); mp.set_default_timeout(12000); mp.on("pageerror", lambda e: errors.append(str(e))); mp.on("dialog", lambda d: d.accept())
    mp.goto(ORIGIN + "/", wait_until="domcontentloaded")
    expect(mp.frame_locator('iframe[title="Tasarım tuvali"]').get_by_role("button", name="Örnek kart", exact=True)).to_be_visible()
    mp.locator('[title="Tuval ayarları"]').click()
    mp.get_by_role("button", name="Telefon").click()
    expect(mp.locator(".ds-frame-label")).to_have_text("Telefon · 390 × 844")
    ok(mp.evaluate("document.documentElement.scrollWidth<=innerWidth+1"), "telefonda yatay taşma yok")
    mp.screenshot(path=str(SHOTS / "4-telefon.png"))
    ok(not errors, "telefonda da sayfa hatası yok")
    browser.close()
print(f"{sum(1 for r in results if r[0])}/{len(results)} kontrol geçti")
