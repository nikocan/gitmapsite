"""Verify shared composer controls, preview feedback and the actual clipboard."""
from os import getenv
from pathlib import Path
from playwright.sync_api import expect
from browser_support import BASE_URL, ROOT, setup, sync_playwright

fixture = (ROOT / "tools/acceptance/v6280-fixture.js").read_text().replace('const version="6.28.0"', 'const version="6.60.0"')
fixture = fixture.replace("setTimeout(resolve,45)", "setTimeout(resolve,260)")
shots = Path(getenv("GIT8_SCREEN_DIR")) if getenv("GIT8_SCREEN_DIR") else None
if shots:
    shots.mkdir(parents=True, exist_ok=True)
work = 'Çalışma ortamı: kaynak, proje, dal ve mod'
send_shape = """button => {
 const surface=getComputedStyle(button,"::before"), box=button.getBoundingClientRect();
 return [box.width,box.height,getComputedStyle(button).borderRadius,surface.inset,surface.backgroundColor];
}"""


def fit(page, locator="html"):
    assert page.locator(locator).evaluate("el=>el.scrollWidth<=el.clientWidth+1"), locator


def pulse(surface, state):
    expect(surface.locator(f'[data-gm-interaction-pulse="{state}"]')).to_have_count(1, timeout=2400)


with sync_playwright() as playwright:
    for width in [1440, 390, 320]:
        browser, page = setup(playwright, width)
        page.set_default_timeout(8000)
        page.context.grant_permissions(["clipboard-read", "clipboard-write"], origin=BASE_URL)
        page.route("**/config.js", lambda route: route.fulfill(content_type="application/javascript", body=fixture))
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.goto(BASE_URL+"/#baglantilar")
        page.add_style_tag(content="#qa-controls{display:none!important}")
        modes = page.get_by_role("group", name="Çalışma modu", exact=True)
        modes.get_by_role("button",name="Sohbet",exact=True).click()
        chat = page.get_by_role("textbox",name="Asistana mesaj")
        chat.fill("Pano testi")
        chat.press("Control+a")
        chat.press("Control+x")
        assert chat.input_value() == ""
        pulse(page, "cut")
        chat.press("Control+v")
        expect(chat).to_have_value("Pano testi")
        pulse(page, "paste")
        actions = page.locator(".cp-box .prompt-editor-actions")
        send = actions.get_by_role("button",name="Gönder",exact=True)
        chat_shape = send.evaluate(send_shape)
        chat_editor = page.locator(".cp-box.prompt-editor").evaluate("el=>[el.clientHeight,getComputedStyle(el).backgroundColor]")
        chat_bg = page.locator(".chat-workspace .main>.cp").evaluate("el=>[getComputedStyle(el).backgroundColor,getComputedStyle(el).backgroundImage]")
        assert chat_shape[:4] == [36,36,"50%","4px"], chat_shape
        for label in ["Sesle yaz","Ekler ve araçlar"]:
            expect(actions.get_by_label(label,exact=True).first).to_be_visible()
        send.click()
        stop = actions.get_by_role("button",name="Yanıtı durdur")
        expect(stop).to_be_visible()
        expect(stop.locator(".prompt-send-ring")).to_have_css("animation-name","none")
        if width == 1440 and shots:
            page.screenshot(path=shots/"sohbet-gonderiliyor.png",animations="disabled")
        expect(page.locator(".cp-u").last).to_have_css("background-color","rgb(32, 62, 110)")
        stop.click()
        expect(send).to_be_visible()
        fit(page)
        if width == 1440:
            page.emulate_media(reduced_motion="no-preference")
            chat.fill("Hareketli halka testi")
            send.click()
            expect(stop.locator(".prompt-send-ring")).to_have_css("animation-name","spin")
            stop.click()
            page.emulate_media(reduced_motion="reduce")
            page.evaluate('GitmappSpectrum.setTheme("light")')
            expect(page.locator(".cp-u").last).to_have_css("background-color","rgb(220, 233, 255)")
            page.evaluate('GitmappSpectrum.setTheme("dark")')

        modes.get_by_role("button",name="Çalışma",exact=True).click()
        if width <= 820:
            page.locator(".work-bar .work-new:visible").click()
        else:
            page.get_by_role("button",name="Yeni çalışma",exact=True).first.click()
        field = page.get_by_role("textbox",name="Proje fikri")
        field.fill("Yeni iş için kompakt istem")
        studio_actions = page.locator(".gin.prompt-editor:visible .prompt-editor-actions")
        assert studio_actions.get_by_role("button",name="Gönder",exact=True).evaluate(send_shape)==chat_shape
        studio_editor = page.locator(".gin.prompt-editor:visible").evaluate("el=>[el.clientHeight,getComputedStyle(el).backgroundColor]")
        studio_bg = page.locator(".studio-start").evaluate("el=>[getComputedStyle(el).backgroundColor,getComputedStyle(el).backgroundImage]")
        assert abs(studio_editor[0]-chat_editor[0])<=3 and studio_editor[1]==chat_editor[1], (studio_editor,chat_editor)
        assert studio_bg==chat_bg, (studio_bg,chat_bg)
        expect(page.get_by_role("toolbar",name=work).get_by_text("Yerel taslak",exact=True)).to_be_visible()
        assert field.evaluate(f"""e=>e.getBoundingClientRect().top>
         document.querySelector('[aria-label="{work}"]').getBoundingClientRect().top""")
        fit(page,".prompt-context")
        if shots:
            page.screenshot(path=shots/f"yeni-calisma-{width}.png",animations="disabled")

        page.evaluate("""() => {
          const project=structuredClone(GM_WORKSPACE_QA.project);
          delete project.appId;
          project.gitContext={source:"github",name:"tasarim-yeni",base:"main",repo:"ornek/forma-depo"};
          dispatchEvent(new CustomEvent("gm:studio",{detail:{...project,openWorkspace:true}}));
        }""")
        toolbar = page.get_by_role("toolbar",name=work)
        expect(toolbar.get_by_text("ornek/forma-depo",exact=True)).to_be_visible()
        expect(toolbar.get_by_text("tasarim-yeni",exact=True)).to_be_visible()
        fit(page)
        if width == 1440 and shots:
            page.screenshot(path=shots/"stüdyo-depo-ve-dal.png",animations="disabled")
        pane = page.locator("#studio-workspace-pane")
        tabs = pane.get_by_role("tablist",name="Çalışma görünümleri")
        tabs.get_by_role("tab",name="Önizleme",exact=True).click()
        frame = pane.frame_locator('iframe[title="Önizleme"]')
        heading = frame.get_by_role("heading",name="Yeni sezon, yeni başlangıç.")
        heading.wait_for()
        pane.get_by_role("button",name="Öğe seç",exact=True).click()
        heading.click()
        pulse(frame,"select")
        expect(heading).to_have_attribute("data-gms-selected","")
        if width == 1440:
            tabs.get_by_role("tab",name="Kod",exact=True).click()
            pane.get_by_role("button",name="Kodu kopyala").click()
            pulse(page,"copy")
            assert "Yeni sezon" in page.evaluate("navigator.clipboard.readText()")
        tabs.get_by_role("tab",name="Tasarımı düzenle",exact=True).click()
        design = pane.frame_locator('iframe[title="Tasarım tuvali"]')
        design.get_by_role("heading",name="Yeni sezon, yeni başlangıç.").click()
        pulse(design,"select")
        if width > 820:
            design_text = pane.get_by_label("Metin",exact=True)
            design_text.fill("Daha kompakt bir çalışma")
            pane.get_by_role("button",name="Taslağa kaydet",exact=True).click()
            pulse(page,"save")
        assert not errors, errors
        print(width,"sohbet, yeni çalışma, depo/dal, pano ve tuval doğrulandı",flush=True)
        browser.close()
