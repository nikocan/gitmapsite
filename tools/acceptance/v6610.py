"""Check the opening field under real pointer, theme and motion changes."""
import os
from pathlib import Path
from playwright.sync_api import expect
from browser_support import BASE_URL, ROOT, setup, sync_playwright

fixture = (ROOT / "tools/acceptance/v6280-fixture.js").read_text().replace('const version="6.28.0"', 'const version="6.61.0"')
output = Path(os.environ["GIT8_SCREEN_DIR"]) if os.getenv("GIT8_SCREEN_DIR") else None
if output:
    output.mkdir(parents=True, exist_ok=True)

# Count rendering in the test runner so production never has to expose frame metrics.
track_draws = """
window.fieldDraws=0;
const clear=CanvasRenderingContext2D.prototype.clearRect;
CanvasRenderingContext2D.prototype.clearRect=function(...args){
 if(this.canvas.classList.contains("opening-field")) window.fieldDraws++;
 return clear.apply(this,args);
};
"""
sample = """(canvas,point) => {
 const box=canvas.getBoundingClientRect(),scale=canvas.width/box.width;
 const x=Math.max(0,Math.round((point.x-box.left-58)*scale));
 const y=Math.max(0,Math.round((point.y-box.top-58)*scale));
 const data=canvas.getContext("2d").getImageData(x,y,Math.min(canvas.width-x,Math.round(116*scale)),
  Math.min(canvas.height-y,Math.round(116*scale))).data;
 let intensity=0;
 for(let i=3;i<data.length;i+=4)intensity+=data[i];
 return intensity;
}"""


def setup_page(engine, width, normal=True):
    browser, page = setup(engine, width)
    page.set_viewport_size({"width": width, "height": 900 if width > 420 else 844})
    page.emulate_media(reduced_motion="no-preference" if normal else "reduce")
    page.set_default_timeout(7000)
    page.route("**/config.js", lambda route: route.fulfill(content_type="application/javascript", body=fixture))
    page.add_init_script(track_draws)
    return browser, page


def field(page):
    canvas = page.locator(".opening-field:visible")
    expect(canvas).to_have_count(1)
    expect(canvas).to_have_css("pointer-events", "none")
    expect(canvas).to_have_attribute("aria-hidden", "true")
    page.wait_for_function("window.fieldDraws > 0")
    return canvas


def fits(page):
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")


def quiet(page):
    # Compare frame counters across separate browser calls, after pending frame callbacks.
    for _ in range(16):
        count=page.evaluate("window.fieldDraws")
        page.wait_for_timeout(140)
        if page.evaluate("window.fieldDraws")==count:
            return
    raise AssertionError("Opening field kept drawing after settling")


with sync_playwright() as engine:
    browser, page = setup_page(engine, 1440)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(BASE_URL+"/#ana")
    page.add_style_tag(content="#qa-controls{display:none!important}")
    canvas = field(page)
    assert canvas.evaluate("canvas => canvas.width * canvas.height <= 1405000")
    finish = page.locator(".home-reference-composer")
    expect(finish.get_by_role("textbox")).to_be_visible()
    fits(page)
    quiet(page)
    box = canvas.bounding_box()
    point={"x":box["x"]+box["width"]*.23,"y":box["y"]+box["height"]*.43}
    resting=canvas.evaluate(sample,point)
    assert resting>0
    if output:
        page.screenshot(path=output/"acilis-acik.png")
    page.evaluate('GitmappSpectrum.setTheme("dark")')
    quiet(page)
    dark=canvas.evaluate(sample,point)
    page.mouse.move(point["x"],point["y"])
    quiet(page)
    assert canvas.evaluate(sample,point)>dark*1.35
    if output:
        page.screenshot(path=output/"acilis-koyu-isik.png")
    page.mouse.move(4,4)
    quiet(page)
    assert abs(canvas.evaluate(sample,point)-dark)<max(24,dark*.03)

    composer=finish.get_by_role("textbox")
    composer.fill("Korunacak açılış taslağı")
    expect(composer).to_be_focused()
    expect(composer).to_have_value("Korunacak açılış taslağı")
    page.goto(BASE_URL+"/#baglantilar")
    page.add_style_tag(content="#qa-controls{display:none!important}")
    page.get_by_role("group",name="Çalışma modu").get_by_role("button",name="Sohbet",exact=True).click()
    field(page)
    quiet(page)
    if output:
        page.screenshot(path=output/"sohbet-acilisi.png")
    chat=page.get_by_role("textbox",name="Asistana mesaj")
    chat.fill("İlk sohbet")
    page.get_by_role("button",name="Gönder",exact=True).click()
    expect(page.locator(".opening-field:visible")).to_have_count(0)
    expect(page.locator(".cp-u").last).to_have_text("İlk sohbet")

    page.get_by_role("group",name="Çalışma modu").get_by_role("button",name="Çalışma",exact=True).click()
    page.get_by_role("button",name="Yeni çalışma",exact=True).first.click()
    field(page)
    expect(page.get_by_role("textbox",name="Proje fikri")).to_be_visible()
    quiet(page)
    if output:
        page.screenshot(path=output/"yeni-calisma.png")
    assert not errors, errors
    browser.close()

    for width in (390,320):
        browser,page=setup_page(engine,width,normal=False)
        page.goto(BASE_URL+"/#ana")
        page.add_style_tag(content="#qa-controls{display:none!important}")
        canvas=field(page)
        quiet(page)
        state=canvas.evaluate("el => el.toDataURL()")
        rect=canvas.bounding_box()
        page.mouse.move(rect["x"]+rect["width"]*.2,rect["y"]+80)
        quiet(page)
        assert canvas.evaluate("el => el.toDataURL()")==state
        fits(page)
        if output and width==390:
            page.screenshot(path=output/"acilis-telefon.png")
        page.emulate_media(forced_colors="active")
        expect(canvas).to_be_hidden()
        expect(page.get_by_role("textbox",name="Yeni proje fikri")).to_be_visible()
        browser.close()

print("Home, chat and new Studio work · cursor, theme, 390/320px and reduced motion verified")
