"""v6.105.0 — Dot paneli yeniden tasarımı: sade başlık, + ve ⋯ menüleri, alttan Hatırlatmalar sayfası.
Masaüstü ve telefonda, koyu ve açık temada ekran görüntüsü alır; taşma ve dokunma alanlarını denetler."""
from pathlib import Path

from browser_support import BASE_URL, ROOT, setup, sync_playwright
from playwright.sync_api import expect

source = (ROOT / "tools/acceptance/v6860-dot.py").read_text()
namespace = {"ROOT": ROOT}
exec(source.split("def emit")[0].split("from playwright.sync_api import expect", 1)[1], namespace)
fixture = namespace["fixture"]
OUT = ROOT / "validation/screens/v6105"
OUT.mkdir(parents=True, exist_ok=True)

with sync_playwright() as engine:
    for width in (1440, 390):
        for theme in ("dark", "light"):
            browser, page = setup(engine, width)
            page.set_default_timeout(12000)
            errors = []
            page.on("pageerror", lambda error: errors.append(str(error)))
            page.add_init_script(f"try{{localStorage.setItem('gmAppearance','{theme}')}}catch(e){{}}")
            page.route("**/config.js", lambda route: route.fulfill(content_type="application/javascript", body=fixture))
            page.goto(BASE_URL + "/#kod-ajani", wait_until="domcontentloaded")
            page.add_style_tag(content="#qa-controls{display:none!important}")
            page.wait_for_function("window.GitmappSpectrum")
            page.evaluate(f"window.GitmappSpectrum.setTheme('{theme}')")
            page.get_by_role("button", name="Dot ile konuş", exact=True).click()
            panel = page.get_by_role("dialog", name="Dot çalışma asistanı")
            expect(panel.get_by_role("heading", name="Ne üzerinde çalışalım?")).to_be_visible()
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
            tag = f"{width}-{theme}"
            page.screenshot(path=str(OUT / f"dot-bos-{tag}.png"))

            # Öneri yazma alanını doldurur; Enter gönderir.
            panel.get_by_role("button", name="Maillerimi özetle").click()
            box = panel.get_by_role("textbox", name="Dot’a mesaj")
            expect(box).to_have_value("Maillerimi özetle")
            box.press("Enter")
            expect(panel.get_by_role("log")).to_contain_text("Birlikte yapabiliriz.")
            box.fill("Vitrine başlık ekle")
            box.press("Enter")
            expect(panel.get_by_role("region", name="Görev isteğini onayla")).to_be_visible()
            page.screenshot(path=str(OUT / f"dot-sohbet-{tag}.png"))
            panel.get_by_role("button", name="Vazgeç").click()

            # + menüsü: araçlar tek yerde; Escape kapatır, panel açık kalır.
            panel.get_by_role("button", name="Araçlar", exact=True).click()
            tools = panel.get_by_role("menu", name="Dot araçları")
            for name in ("Mail", "Notlar", "Sunum", "Hatırlatmalar"):
                expect(tools.get_by_role("menuitem", name=name)).to_be_visible()
            page.screenshot(path=str(OUT / f"dot-arac-menusu-{tag}.png"))
            page.keyboard.press("Escape")
            expect(tools).not_to_be_visible()
            expect(panel).to_be_visible()

            # ⋯ menüsü: Sahne, canlı kontrol ve bağlam bilgisi burada.
            panel.get_by_role("button", name="Diğer seçenekler").click()
            more = panel.get_by_role("menu", name="Dot seçenekleri")
            expect(more.get_by_role("menuitem", name="Sahne ve sunum")).to_be_visible()
            expect(more.get_by_role("menuitem", name="Canlı siteyi kontrol et")).to_be_visible()
            page.screenshot(path=str(OUT / f"dot-secenekler-{tag}.png"))
            page.keyboard.press("Escape")

            # Hatırlatmalar alttan açılan sayfada; başlıktaki kapat düğmesi erişilebilir kalır.
            panel.get_by_role("button", name="Araçlar", exact=True).click()
            panel.get_by_role("menuitem", name="Hatırlatmalar").click()
            sheet = panel.get_by_role("region", name="Hatırlatmalar")
            expect(sheet.get_by_role("button", name="Hatırlatma ekle")).to_be_visible()
            sheet.get_by_role("button", name="Hatırlatma ekle").click()
            page.screenshot(path=str(OUT / f"dot-hatirlatmalar-{tag}.png"))
            page.keyboard.press("Escape")
            expect(sheet).not_to_be_visible()

            if width == 390:
                small = page.evaluate("""[...document.querySelectorAll('.gm-dot button:not(.gm-dot-step)')]
                  .filter(b => b.offsetParent).filter(b => { const r = b.getBoundingClientRect(); return r.width < 36 || r.height < 36; })
                  .map(b => b.getAttribute('aria-label') || b.textContent.trim())""")
                assert not small, small
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
            assert not errors, errors
            browser.close()
            print(f"{tag} · Dot yeniden tasarımı geçti", flush=True)
