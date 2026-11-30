"""Exercise Studio's automatic contrast report, device changes and theme changes."""
import re

from playwright.sync_api import expect

from browser_support import BASE_URL, setup, sync_playwright


SOURCE = """
<!doctype html><html lang="tr" data-theme="light">
<head><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Kontrast kontrolü</title><style>
  html { color: #111; background: #fff; }
  body { margin: 0; padding: 20px; font: 16px system-ui; }
  p { margin: 0 0 6px; }
  h1 { font-size: 24px; }
  .ordinary, .large, .bold { color: #888; }
  .large { font-size: 24px; }
  .bold { font-size: 19px; font-weight: 700; }
  .very-light { color: #aaa; font-size: 24px; }
  .layer { background-color: rgba(255, 255, 255, .5); }
  .alpha { color: rgba(0, 0, 0, .45); }
  .gradient { background-image: linear-gradient(#fff, #111); color: #777; }
  .narrow { color: #111; }
  @media (max-width: 600px) { .narrow { color: #888; } }
  html[data-theme=dark] { color: #fff; background: #101010; }
  html[data-theme=dark] .ordinary, html[data-theme=dark] .narrow { color: #eee; }
  html[data-theme=dark] .dark-only { color: #555; }
</style></head>
<body>
<h1>Kontrast örnekleri</h1>
<p class="ordinary">Normal gri metin</p>
<p class="large">Büyük gri metin</p>
<p class="bold">Kalın büyük gri metin</p>
<p class="very-light">Büyük soluk metin</p>
<div class="layer"><p class="alpha">Yarı saydam metin</p></div>
<p class="gradient">Degradeli alan</p>
<button disabled style="color:#eee;background:#fff">Devre dışı düğme</button>
<p class="narrow">Dar ekranda soluk metin</p>
<p class="dark-only">Koyu modda soluk metin</p>
</body></html>
"""

with sync_playwright() as playwright:
    for width in (390, 1440):
        browser, page = setup(playwright, width)
        page.set_default_timeout(12000)
        page.route("**/api/health", lambda route: route.fulfill(json={"ok": True}))
        page.route("**/api/ai/models", lambda route: route.fulfill(json={"platform": [], "byok": []}))
        errors = []
        ai_calls = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.on("request", lambda request: ai_calls.append(request.url)
                if request.method == "POST" and "/api/ai/" in request.url else None)
        page.goto(BASE_URL + "/#studio", wait_until="domcontentloaded")
        page.wait_for_function("typeof withQA === 'function' && !!document.querySelector('textarea.gta')")
        page.evaluate("""(source) => dispatchEvent(new CustomEvent('gm:studio', {
            detail: {html:source, title:'Kontrast kontrolü', kind:'app', previewDevice:'phone'}
        }))""", SOURCE)

        def device(name):
            control = page.get_by_role("group", name="Cihaz").get_by_role("button", name=name + " görünümü")
            control.click()
            expect(control).to_have_attribute("aria-pressed", "true")

        preview = page.frame_locator('iframe[title="Önizleme"]').first
        expect(preview.get_by_role("heading", name="Kontrast örnekleri")).to_be_visible()
        check = page.get_by_role("button", name=re.compile(r"^Tasarım denetimi · \d+ uyarı"))
        expect(check).to_have_attribute("aria-expanded", "false")
        check.press("Enter")
        expect(check).to_have_attribute("aria-expanded", "true")
        warning = page.locator(".dq-flow .dq-list li").filter(has_text="Düşük metin kontrastı")
        expect(warning).to_be_visible()
        expect(warning).to_contain_text("Normal gri metin” · 3,54:1 (en az 4,5:1)")
        expect(warning).to_contain_text("Büyük soluk metin” · 2,32:1 (en az 3:1)")
        expect(warning).to_contain_text("Yarı saydam metin")
        expect(warning).to_contain_text("Dar ekranda soluk metin")
        expect(warning).not_to_contain_text("Büyük gri metin")
        expect(warning).not_to_contain_text("Kalın büyük gri metin")
        expect(warning).not_to_contain_text("Degradeli alan")
        expect(warning).not_to_contain_text("Devre dışı düğme")

        # The frame observes theme changes without waiting for a new generation or click.
        preview.locator("html").evaluate("root => root.dataset.theme = 'dark'")
        expect(warning).to_contain_text("Koyu modda soluk metin")
        expect(warning).not_to_contain_text("Normal gri metin")
        preview.locator("html").evaluate("root => root.dataset.theme = 'light'")
        expect(warning).to_contain_text("Dar ekranda soluk metin")
        expect(warning).not_to_contain_text("Koyu modda soluk metin")

        tools = page.get_by_role("button", name="Daha fazla araç")
        tools.press("Enter")
        menu = page.get_by_role("menu")
        expect(menu).to_be_visible()
        page.wait_for_function('document.activeElement?.closest("[role=menu]") != null')
        page.keyboard.press("ArrowDown")
        page.keyboard.press("Escape")
        expect(menu).to_have_count(0)
        expect(tools).to_be_focused()

        device("Masaüstü")
        expect(warning).to_contain_text("Normal gri metin")
        if width == 1440:
            expect(warning).not_to_contain_text("Dar ekranda soluk metin")
        device("Telefon")
        expect(warning).to_contain_text("Dar ekranda soluk metin")
        assert not ai_calls, ai_calls
        assert not errors, errors
        print(f"{width}px · kontrast, tema, cihaz ve klavye odağı doğrulandı", flush=True)
        browser.close()
