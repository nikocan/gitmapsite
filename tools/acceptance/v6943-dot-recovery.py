"""v6.94.3 — Dot sees Studio failures, explains the real error, self-retries safe ones and auto-sends in Auto mode."""
from browser_support import BASE_URL, ROOT, setup, sync_playwright
from playwright.sync_api import expect

# Reuse the Dot fixture (fake API, fake voice) from the v6.86 acceptance check without running its scenario.
exec((ROOT / "tools/acceptance/v6860-dot.py").read_text().split("with sync_playwright() as engine:")[0])
SHOTS = ROOT / "validation/screens/v6943"
SHOTS.mkdir(parents=True, exist_ok=True)

FAIL = """(run) => dispatchEvent(new CustomEvent('gm:studio-run', {detail: {session: window.__gmStudio.dotSession, run}}))"""

with sync_playwright() as engine:
    for width in (1440, 390):
        browser, page = setup(engine, width)
        page.set_default_timeout(12000)
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.route("**/config.js", lambda route: route.fulfill(content_type="application/javascript", body=fixture))
        page.goto(BASE_URL + "/#kod-ajani", wait_until="domcontentloaded")
        page.add_style_tag(content="#qa-controls{display:none!important}")
        expect(page.get_by_role("button", name="Dot ile konuş", exact=True)).to_be_visible()
        page.evaluate("location.hash = '#studio'")
        try:
            page.wait_for_function("window.__gmStudio?.acik")
        except Exception:
            page.screenshot(path=str(SHOTS / f"debug-{width}.png"))
            raise
        page.evaluate("dispatchEvent(new CustomEvent('gm:dot-open', {detail: {}}))")
        panel = page.get_by_role("dialog", name="Dot çalışma asistanı")
        expect(panel.get_by_role("combobox", name="Kod projesi")).to_contain_text("Stüdyo")
        log = panel.get_by_role("log")

        # Gözle + Teşhis + Onar: geçici hata → gerçek mesaj, sorulmadan, Auto kipte kendiliğinden yeniden deneme
        page.evaluate(FAIL, {"status": "error", "kind": "agent", "error": "Yapılacaklar listesi çıkarılamadı, tekrar deneyin",
                             "code": 502, "canRetry": True, "at": 0})
        expect(log).to_contain_text("Yapılacaklar listesi çıkarılamadı")
        expect(log).to_contain_text("Kendim yeniden deniyorum")
        expect(panel.get_by_text("son iş yeniden deneniyor (1/2)", exact=False)).to_be_visible()

        # Kredi/yetki hatası yeniden denenmez; nedeni söylenir
        page.evaluate(FAIL, {"status": "error", "kind": "build", "error": "Yetersiz kredi", "code": 402, "canRetry": True, "at": 0})
        expect(log).to_contain_text("yeniden denemeyle çözülmez")

        # Yazılı sohbet Stüdyo'nun canlı durumunu sunucuya taşır
        text = panel.get_by_role("textbox", name="Dot’a mesaj")
        text.fill("Neden tamamlanamadı?")
        panel.get_by_role("button", name="Gönder", exact=True).click()
        expect(log).to_contain_text("Birlikte yapabiliriz.")
        assert page.evaluate("dotQA.messages.some(m => m.text === 'Neden tamamlanamadı?' && 'studioState' in m && m.pendingProposal === false)")

        # Auto kip: öneri 5 sn sonra kendiliğinden Stüdyo'ya gider; düzenlenirse bekler
        text.fill("Vitrine başlık ekle")
        panel.get_by_role("button", name="Gönder", exact=True).click()
        expect(panel.get_by_text("sn içinde Stüdyo’ya gönderilecek", exact=False)).to_be_visible()
        page.screenshot(path=str(SHOTS / f"dot-auto-{width}.png"))
        page.wait_for_function("dotQA.actions.some(action => action.kind === 'studio')", timeout=15000)
        expect(panel.get_by_role("textbox", name="Onaylanacak kod isteği")).to_have_count(0)

        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        assert not errors, errors
        browser.close()
        print(f"{width}px · Dot recovery, grounding and auto-send passed", flush=True)
