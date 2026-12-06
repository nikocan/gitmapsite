"""Verify the design library and optionally regenerate its working-app covers."""

from datetime import date, timedelta
from io import BytesIO
import sys
from pathlib import Path

from PIL import Image
from browser_support import BASE_URL, ROOT, setup, sync_playwright

COVERS = ROOT / "catalog/design-library/covers"
CAPTURE = "--capture" in sys.argv
EXAMPLES = """
async () => {
 const {designExamples}=await import('/catalog/design-library/data.js');
 const {makeDesignProject}=await import('/catalog/design-library/project.js');
 return Promise.all(designExamples.map(async example=>({
  ...example,source:await makeDesignProject(example)
 })));
}
"""


def fit(page):
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 1"), page.url


def save_cover(page, target, size=(720, 432)):
    shot = page.screenshot(animations="disabled")
    image = Image.open(BytesIO(shot)).convert("RGB")
    image.thumbnail(size, Image.Resampling.LANCZOS)
    image.save(target, quality=80, method=4)


def use_workflow(page, example):
    page.locator("[data-open]").first.click()
    layout = example["layout"]
    if layout in ("threads", "notes"):
        page.locator("#write [name=text]").fill("Örnek not <em>metin</em>")
        page.locator("#write button").click()
        assert page.locator("#notice").inner_text()
    elif layout == "booking":
        page.locator("#booking [name=day]").fill((date.today() + timedelta(days=2)).isoformat())
        page.locator("#booking [name=guest]").fill("Bir ziyaretçi")
        page.locator("#booking button").click()
        assert "Bir ziyaretçi" in page.locator(".log").inner_text()
    else:
        if layout == "studio":
            page.locator('button[data-scene="poster"]').click()
            assert page.locator("figure.canvas").get_attribute("data-scene") == "poster"
        if layout == "media":
            page.get_by_role("button", name="Görsel anlatımı oynat").click()
            assert page.locator(".media-stage.playing").count() == 1
            page.get_by_role("button", name="Sonraki kare").click()
            assert page.get_by_role("progressbar", name="Sahne sırası").get_attribute("value") == "2"
        page.locator("[data-apply]").click()
        if layout == "commerce":
            page.locator('nav [data-page="saved"]').click()
            assert "Sepet toplamı" in page.locator(".checkout").inner_text()
            page.locator("[data-checkout]").click()
            assert "Deneme siparişi" in page.locator(".log").inner_text()
    page.reload(wait_until="domcontentloaded")
    page.locator('nav [data-page="history"]').click()
    assert page.locator(".log li").count() == 1 or (layout == "commerce" and page.locator(".log li").count() > 0)
    fit(page)


with sync_playwright() as p:
    browser, page = setup(p, 1152)
    page.set_default_timeout(6500)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.route("**/design-fixture", lambda route: route.fulfill(content_type="text/html", body="<!doctype html>"))
    page.goto(BASE_URL + "/design-fixture")
    examples = page.evaluate(EXAMPLES)
    assert len(examples) == len({example["id"] for example in examples}) == 100
    assert len({example["reference"] for example in examples}) == 100
    assert len({example["layout"] for example in examples}) == 10
    assert {kind: sum(e["kind"] == kind for e in examples) for kind in ("app", "web")} == {"app": 50, "web": 50}

    def deliver(route):
        example = examples_by_path[route.request.url.rsplit("/", 1)[-1]]
        route.fulfill(content_type="text/html; charset=utf-8", body=example["source"])

    examples_by_path = {example["id"]: example for example in examples}
    page.route("**/design-test/*", deliver)
    if CAPTURE:
        COVERS.mkdir(exist_ok=True)
    for example in examples:
        url = BASE_URL + "/design-test/" + example["id"]
        page.set_viewport_size({"width": 1152, "height": 691})
        page.goto(url)
        fit(page)
        assert page.locator("main h1").count() == 1
        assert page.locator("img").evaluate_all("images => images.every(img => img.complete && img.naturalWidth > 0)")
        if CAPTURE:
            save_cover(page, COVERS / (example["id"] + ".webp"))
        else:
            assert (COVERS / (example["id"] + ".webp")).is_file()
        page.set_viewport_size({"width": 320, "height": 750})
        fit(page)
        use_workflow(page, example)
        page.evaluate("localStorage.clear()")

    for template in ["mimari","forma","sofra","akisoperasyon","molaseans","etkinlik","cicek","detaygaraj","fotostudyo","kavurma","patik","pilates"]:
        for width in (320, 1152):
            page.set_viewport_size({"width":width,"height":750})
            page.goto(BASE_URL+"/templates/"+template+".html")
            fit(page)
            assert page.locator("h1").first.is_visible()
    page.goto(BASE_URL+"/templates/sofra.html")
    for count in (1,2,2):
        page.locator("[name=guest]").fill("Örnek konuk")
        page.locator("[name=day]").fill((date.today()+timedelta(days=2)).isoformat())
        page.locator("[name=slot]").select_option(index=1)
        page.locator("[name=guests]").select_option("6")
        page.locator("#task button").click()
        assert page.locator("#records li").count()==min(count,2)
    assert "yeterli yer yok" in page.locator("#status").inner_text()
    page.set_viewport_size({"width": 1440, "height": 900})
    page.goto(BASE_URL + "/#sablonlar")
    page.get_by_role("button", name="Tasarım kütüphanesini aç").click()
    library = page.locator(".design-library")
    library.get_by_role("heading", name="Tasarım kütüphanesi").wait_for()
    assert page.url.endswith("#tasarim-kutuphanesi")
    library.get_by_role("button", name="Ürün referansları").click()
    library.get_by_role("searchbox").fill("Vercel")
    assert library.get_by_text("Bu filtrelere uygun sonuç yok.").is_visible()
    library.get_by_role("searchbox").fill("GitHub")
    assert library.get_by_role("link", name="GitHub sitesini aç").get_attribute("href") == "https://github.com"
    library.get_by_role("button", name="Kod Seyir Defteri örneği").click()
    dialog = page.get_by_role("dialog", name="Kod Seyir Defteri")
    dialog.get_by_role("button", name="Akış ve kaynaklar").click()
    assert dialog.get_by_role("link", name="shadcn/ui").is_visible()
    frame = page.frame_locator(".dl-viewport iframe")
    frame.get_by_role("heading", name="Çalışma alanı").wait_for()
    dialog.get_by_role("button", name="Telefon").click()
    with page.expect_download() as download:
        dialog.get_by_role("button", name="HTML indir").click()
    assert download.value.suggested_filename == "github.html"
    page.keyboard.press("Escape")
    assert not dialog.is_visible()
    assert library.get_by_role("button", name="Kod Seyir Defteri örneği").evaluate("el => document.activeElement === el")

    library.get_by_role("button", name="Kod Seyir Defteri örneği").click()
    dialog.get_by_role("button", name="Stüdyo’da aç").click()
    page.wait_for_url("**/#studio")
    design = page.frame_locator('iframe[title="Tasarım tuvali"]')
    design.get_by_role("heading", name="Çalışma alanı").wait_for()
    page.goto(BASE_URL + "/#tasarim-kutuphanesi")
    library.get_by_role("button", name="Atölye Perdesi örneğini aç").click()
    with page.expect_download() as export:
        page.get_by_role("dialog", name="Atölye Perdesi").get_by_role("button", name="HTML indir").click()
    exported = Path(export.value.path()).read_text()
    assert "data:image/webp;base64," in exported
    assert BASE_URL not in exported
    assert not errors, errors
    browser.close()
    print("100 örnek · 100 referans · 10 iş akışı · 320 px · HTML indirildi · Stüdyo’ya aktarıldı")
