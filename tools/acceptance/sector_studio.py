"""Verify sector catalog browsing, guide playback, and the Studio hand-off."""
import re
from playwright.sync_api import expect
from browser_support import BASE_URL, setup, sync_playwright

catalog=BASE_URL+'/catalog/sector-studio/'
with sync_playwright() as pw:
    for width in (1440,390,320):
        browser,page=setup(pw,width)
        page.set_default_timeout(8500)
        errors=[]
        requests=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.route('**/api/health',lambda r:r.fulfill(json={'ok':True}))
        page.route('**/api/store**',lambda r:r.fulfill(json={'apps':[]}))
        page.route('**/api/ai/models',lambda r:r.fulfill(json={'platform':[],'byok':[]}))
        page.route('**/api/ai/generate',lambda r:(requests.append(r.request.url),r.fulfill(json={})))
        page.goto(catalog)
        expect(page.locator(".results-head")).to_contain_text("300 tasarım")
        expect(page.locator('.card')).to_have_count(12)
        first_card=page.locator(".card").first
        first_card.scroll_into_view_if_needed()
        cover=first_card.frame_locator("iframe")
        expect(cover.get_by_role("heading",level=1)).to_have_text(first_card.locator("h3 a").inner_text().split("·")[0].strip())
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth + 1')
        page.locator('.catalog-hero > img').evaluate('image=>image.decode()')
        page.get_by_role("button", name="Uygulamaya dönüştürme videosu").click()
        dialog=page.get_by_role("dialog",name="Tasarımdan uygulamaya")
        expect(dialog).to_be_visible()
        duration=dialog.locator("video").evaluate("""video => new Promise((resolve,reject) => {
          video.onloadedmetadata=()=>resolve(video.duration);
          video.onerror=()=>reject(new Error("Rehber videosu yüklenemedi"));
          video.preload="metadata";
          video.load();
        })""")
        assert 23 <= duration <= 25
        expect(dialog.locator("track")).to_have_attribute("srclang","tr")
        page.keyboard.press("Escape")
        expect(dialog).not_to_be_visible()
        page.get_by_role('button',name='Sonraki').click()
        assert 'page=2' in page.url
        page.get_by_label('Ana kategori').select_option('10')
        expect(page.locator(".results-head")).to_contain_text("30 tasarım")
        page.get_by_label('Tasarım türü').select_option('premium')
        expect(page.locator(".results-head")).to_contain_text("10 tasarım")
        page.get_by_label('Ara',exact=True).fill('Konak Portföy')
        expect(page.locator('.card')).to_have_count(1)
        page.get_by_role('link',name='Konak Portföy · Premium · Cam önizle').click()
        frame=page.frame_locator('iframe')
        expect(frame.get_by_role('heading',name='Konak Portföy',exact=True)).to_be_visible()
        assert frame.locator('body').get_attribute('data-format')=='premium'
        assert frame.locator('.hero img').evaluate('image=>image.decode().then(()=>true)')
        expect(frame.locator(".record")).to_have_count(2)
        page.get_by_role("button",name="Telefon",exact=True).click()
        expect(page.locator(".preview-frame")).to_have_class("preview-frame phone")
        page.get_by_role("button",name="Geniş ekran",exact=True).click()
        frame.get_by_role('button',name='Bahçe odası Kayıt oluştur',exact=True).click()
        expect(frame.locator('select[name="option"]')).to_have_value('Bahçe odası')
        frame.get_by_label('Kayıt başlığı').fill('Deneme konaklama')
        frame.get_by_role('button',name='Deneme kaydı oluştur').click()
        expect(frame.locator('#feedback')).to_have_text('Deneme kaydı eklendi.')
        frame.get_by_role('button',name='Tamamla · Deneme konaklama').click()
        expect(frame.locator('#done')).to_have_text('2')
        frame.locator("#status-filter").select_option("done")
        expect(frame.locator(".record")).to_have_count(2)
        frame.get_by_role("button",name="Düzenle · Deneme konaklama").click()
        frame.get_by_label("Kayıt başlığı").fill("Güncellenen konaklama")
        frame.get_by_role("button",name="Değişiklikleri kaydet").click()
        expect(frame.locator("#records")).to_contain_text("Güncellenen konaklama")
        frame.get_by_role('searchbox').fill('Yok')
        expect(frame.locator('#empty')).to_have_text('Aramaya uygun kayıt yok.')
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth + 1')
        page.get_by_role('link',name='Stüdyo’da taslak aç').click()
        stage=page.frame_locator('iframe[title="Önizleme"]').first
        expect(stage.get_by_role('heading',name='Konak Portföy',exact=True)).to_be_visible()
        assert stage.locator("html").evaluate("element=>getComputedStyle(element).colorScheme")=="light"
        prompt=page.get_by_role('textbox',name='Değişiklik isteği')
        expect(prompt).to_have_value(re.compile('Konak Portföy taslağını'))
        assert 'sector-template=' not in page.url and page.url.endswith('#studio')
        assert not requests,requests
        stage.get_by_label('Kayıt başlığı').fill('Stüdyo denemesi')
        stage.get_by_role('button',name='Deneme kaydı oluştur').press('Enter')
        expect(stage.locator('#feedback')).to_have_text('Deneme kaydı eklendi.')
        page.reload()
        expect(stage.locator('#records')).to_contain_text('Stüdyo denemesi')
        assert not requests,requests
        page.goto(BASE_URL+'/#magaza')
        shelf=page.locator('.sector-studio-shelf')
        expect(shelf).to_be_visible()
        shelf.locator('img').scroll_into_view_if_needed()
        assert shelf.locator('img').evaluate('image=>image.decode().then(()=>true)')
        for fmt,label in [('mobile','Mobil uygulamalar'),('web','Web siteleri'),('premium','Premium · Cam')]:
            expect(shelf.get_by_role('link',name=label)).to_have_attribute('href','catalog/sector-studio/?format='+fmt)
        for fmt in ('mobile','web','premium'):
            page.goto(catalog+'?format='+fmt)
            expect(page.locator(".results-head")).to_contain_text("100 tasarım")
            page.locator('.card-link').first.click()
            live=page.frame_locator('iframe').locator('body')
            expect(live).to_have_attribute('data-format',fmt)
            assert live.evaluate("element=>getComputedStyle(element).color === 'rgb(23, 27, 45)'")
            assert live.evaluate("()=>document.documentElement.scrollWidth <= innerWidth + 1")
            if fmt=="mobile":
                mobile=page.frame_locator("iframe")
                mobile.get_by_role("navigation",name="Hızlı menü").get_by_role("link",name="Kayıtlar").click()
                expect(mobile.locator("#list")).to_be_focused()
                expect(mobile.locator(".record")).to_have_count(2)
        assert not errors,errors
        print(width,'catalog filters, prototypes, draft hand-off and data persistence passed',flush=True)
        browser.close()
