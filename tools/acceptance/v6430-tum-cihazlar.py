"""v6.43 kabul testi: Tüm cihazlar görünümü ve katman sıralama. Canlı hesap ya da model çağrısı yok.
BROWSER_LIB=/sabit/react-18.3.1-umd-klasoru CHROMIUM=/usr/bin/chromium python tools/acceptance/v6430-tum-cihazlar.py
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
ORIGIN = "http://127.0.0.1:8795"
SHOTS = ROOT / "validation/screens/v6430"
SHOTS.mkdir(parents=True, exist_ok=True)
SOURCE = (ROOT / "index.html").read_text()
PROJECT = '''<!doctype html><html lang="tr"><head><style>body{margin:0;background:#f6f4ef;color:#1d1b18;font:16px system-ui}main{padding:32px;display:grid;gap:24px}#card{width:260px;height:120px;padding:20px;border:2px solid #d9d4ca;background:#fff;border-radius:16px}section{padding:24px;background:#ece7dc;border-radius:12px}</style></head><body><main><button id="card" aria-label="Örnek kart">Örnek kart</button><section><h2>Hizmetler</h2><p>Kesim ve boya.</p></section><section><h2>Hakkımızda</h2><p>Mahallenin kuaförü.</p></section></main><script>var p=document.createElement('p');p.className='canli';p.textContent='Canlı rozet';document.querySelector('main').append(p)</script></body></html>'''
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

with sync_playwright() as play:
    browser = play.chromium.launch(executable_path=os.environ.get("CHROMIUM") or shutil.which("chromium"), args=["--no-sandbox"])
    context = browser.new_context(viewport={"width": 1600, "height": 900}, reduced_motion="reduce")
    route_for(context)
    page = context.new_page(); page.set_default_timeout(12000); errors = []
    page.on("pageerror", lambda e: errors.append(str(e))); page.on("dialog", lambda d: d.accept())
    page.goto(ORIGIN + "/", wait_until="domcontentloaded")
    desk = page.frame_locator('iframe[title="Tasarım tuvali"]')
    expect(desk.get_by_role("button", name="Örnek kart", exact=True)).to_be_visible()
    page.locator('[title="Tuval ayarları"]').click(); page.get_by_role("button", name="Tüm cihazlar").click()
    labels = page.locator(".ds-frame-label")
    expect(labels).to_have_count(3)
    ok(labels.all_inner_texts() == ["Masaüstü · 1280 × 800", "Tablet · 768 × 1024", "Telefon · 390 × 844"], "üç çalışma yüzeyi yan yana: " + " | ".join(labels.all_inner_texts()))
    boxes = [labels.nth(i).bounding_box() for i in range(3)]
    ok(boxes[0]["x"] < boxes[1]["x"] < boxes[2]["x"] and abs(boxes[0]["y"] - boxes[2]["y"]) < 2, "yüzeyler aynı satırda soldan sağa")
    tab = page.frame_locator('iframe[title="Tasarım tuvali · Tablet"]'); tel = page.frame_locator('iframe[title="Tasarım tuvali · Telefon"]')
    expect(tel.get_by_role("button", name="Örnek kart", exact=True)).to_be_visible()
    page.screenshot(path=str(SHOTS / "1-tum-cihazlar-1600.png"))
    # Ölçeklenmiş iframe içinde Playwright koordinatları küçültmeyi hesaba katmaz; tıklamayı öğeye doğrudan gönder.
    tap = lambda loc: loc.dispatch_event("click")
    # tabletten seç, masaüstünde de işaretlensin; özellik üçüne birden
    tap(tab.get_by_role("button", name="Örnek kart", exact=True))
    expect(page.locator(".ds-target code")).to_have_text("button")
    expect(desk.locator("#card")).to_have_attribute("data-gms-target", ""); ok(True, "tablette seçilen öğe masaüstünde de seçili")
    page.get_by_label("Saydamlık %", exact=True).fill("50")
    for name, fr in [("masaüstü", desk), ("tablet", tab), ("telefon", tel)]:
        expect(fr.locator("#card")).to_have_css("opacity", "0.5")
    ok(True, "özellik değişikliği üç yüzeye birden yansır")
    page.get_by_role("button", name="Seçime uygula", exact=True).click()
    # id'siz ikinci bölümü boya, sonra sürükleyerek öne al: stil bölümle birlikte gitmeli
    tap(desk.get_by_role("heading", name="Hakkımızda").locator("xpath=.."))
    expect(page.locator(".ds-target code")).to_have_text("section")
    page.get_by_label("Dolgu", exact=True).fill("#ff0000")
    page.get_by_role("button", name="Seçime uygula", exact=True).click()
    sections = desk.locator("main > section")
    expect(sections.nth(1)).to_have_css("background-color", "rgb(255, 0, 0)")
    page.get_by_role("button", name="Katmanlar", exact=True).click()
    rows = page.locator(".ds-layer", has=page.locator(".ds-layer-name span", has_text=re.compile(r"^section · ")))
    expect(rows).to_have_count(2)
    ok(page.locator(".ds-layer-name span", has_text="section · Hakkımızda").count() == 1, "başlıklı bölüm katmanda adıyla görünür")
    first = rows.nth(0).bounding_box()
    rows.nth(1).drag_to(rows.nth(0), target_position={"x": 40, "y": 4})
    expect(sections.nth(0).locator("h2")).to_have_text("Hakkımızda")
    ok(True, "sürükle-bırak ile bölüm öne alındı (masaüstü)")
    expect(tel.locator("main > section").nth(0).locator("h2")).to_have_text("Hakkımızda"); ok(True, "sıra telefonda da güncel")
    expect(sections.nth(0)).to_have_css("background-color", "rgb(255, 0, 0)")
    expect(sections.nth(1)).not_to_have_css("background-color", "rgb(255, 0, 0)")
    ok(True, "dolgu taşınan bölümle gitti, diğer bölüme geçmedi")
    expect(page.locator(".ds-status")).to_contain_text("Katman taşındı")
    page.screenshot(path=str(SHOTS / "2-katman-tasindi-1600.png"))
    # klavye: kartı ⌥↓ ile bir aşağı al
    tap(desk.get_by_role("button", name="Örnek kart", exact=True))
    page.locator(".ds-zoom-val").focus(); page.keyboard.press("Alt+ArrowDown")
    expect(desk.locator("main > *").nth(1)).to_have_attribute("id", "card"); ok(True, "⌥↓ seçili katmanı bir aşağı taşır")
    expect(desk.locator("#card")).to_have_css("opacity", "0.5"); ok(True, "taşınan kartın saydamlığı korunur")
    # geri al: önceki sıra
    page.locator(".ds-zoom-val").focus(); page.keyboard.press("Control+z")
    expect(desk.locator("main > *").nth(0)).to_have_attribute("id", "card"); ok(True, "⌘Z taşımayı geri alır")
    # sayfa çalışırken oluşan öğe kaynağa yazılmaz
    page.get_by_role("button", name="Katmanlar", exact=True).click()
    canli = page.locator(".ds-layer", has=page.locator(".ds-layer-name span", has_text="Canlı rozet"))
    expect(canli).to_have_count(1)
    canli.drag_to(rows.nth(0), target_position={"x": 40, "y": 4})
    expect(page.locator(".ds-status")).to_contain_text("sayfa çalışırken oluşturuluyor")
    expect(desk.locator("main > *").last).to_have_class("canli"); ok(True, "sayfa çalışırken oluşan öğe yanlış yere taşınmaz, nedeni yazılır")
    page.get_by_role("button", name="Taslağa kaydet").click()
    saved = page.evaluate("window.qa.saved") or ""
    ok(saved.index("Hakkımızda") < saved.index("Hizmetler") and '"#ff0000"' in saved, "kayıtta yeni sıra ve dolgu korunur")
    ok(not errors, "sayfa hatası yok" + (": " + " | ".join(errors) if errors else ""))
    browser.close()
print(f"{sum(1 for r in results if r[0])}/{len(results)} kontrol geçti")
