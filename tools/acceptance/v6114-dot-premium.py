"""v6.114.0 — Dot baştan sona yeniden tasarım kabul ve görsel doğrulama testi.
Masaüstü (1440), tablet/iPad (820) ve telefonlarda (390, 320), koyu ve açık temada çalıştırılır;
özel bağlam seçici, hedef kartları, şablon galerisi, başlangıç planı (blueprint), hızlı yanıt çipleri,
yeni sohbet sıfırlama, dokunma alanları ve yatay taşma denetlenir."""
from browser_support import BASE_URL, ROOT, setup, sync_playwright
from playwright.sync_api import expect

source = (ROOT / "tools/acceptance/v6860-dot.py").read_text()
namespace = {"ROOT": ROOT}
exec(source.split("def emit")[0].split("from playwright.sync_api import expect", 1)[1], namespace)
base_fixture = namespace["fixture"]

extra_fixture = r"""
(() => {
  const prevFetch = window.fetch.bind(window);
  const json = (value, status = 200) => new Response(JSON.stringify(value), {status, headers: {"Content-Type": "application/json"}});
  const state = window.dotQA;
  window.fetch = async (input, options = {}) => {
    const url = new URL(input, location.href), method = options.method || "GET";
    const body = options.body ? JSON.parse(options.body) : {};
    if (url.pathname === "/api/agent/projects") {
      return json({projects: [
        {id: "ecza-stg", title: "Eczab2b_oti", repo: "Nikocan/eczab2b-staging", branch: "main", workflows: []},
        {id: "ecza-2b", title: "Eczab2b_oti", repo: "Nikocan/eczab2b", branch: "main", workflows: []}
      ]});
    }
    if (url.pathname === "/api/admin/dot/messages" && method === "DELETE") {
      state.messages = [];
      return json({ok: true});
    }
    if (url.pathname === "/api/admin/dot/chat" && method === "POST") {
      const txt = String(body.text || "").toLowerCase();
      let reply = {id: "reply-" + body.id, role: "assistant", channel: "text", text: "Birlikte yapabiliriz.", at: body.at + 1, studio: body.studio};
      if (txt.includes("yeni proje") || txt.includes("uygulama yapmak")) {
        reply = {
          id: "reply-" + body.id, role: "assistant", channel: "text", at: body.at + 1, studio: body.studio,
          text: "Harika! Sıfırdan **yeni bir uygulama** kurabiliriz.\n- Nasıl bir sektör veya kullanım alanı hedefliyorsun?\n- Web mi yoksa **mobil odaklı** mı olsun?",
          suggestions: ["Emlakçılar için mobil uygulama", "Kafe randevu ve menü uygulaması"]
        };
      } else if (txt.includes("emlak")) {
        reply = {
          id: "reply-" + body.id, role: "assistant", channel: "text", at: body.at + 1, studio: body.studio,
          text: "Harika seçim. **Emlakçı Portföy & CRM** mobil uygulaman için temel planı hazırladım:\n- Portföy ve ilan kartları\n- Müşteri takibi ve gösterim randevuları\n- Fotoğraf galerisi ve hızlı notlar",
          proposal: {kind: "new_project", targetKind: "app", text: "Emlakçılar için portföy, müşteri takibi ve gösterim randevu planlama mobil uygulaması oluştur"},
          blueprint: {
            title: "Emlakçı Portföy & CRM",
            kind: "app",
            platform: "mobil",
            summary: "İlan yönetimi, müşteri takibi ve randevu planlamasını tek mobil akışta birleştirir.",
            modules: ["Portföy & İlanlar", "Müşteri CRM", "Randevu Takvimi", "Fotoğraf Galerisi"],
            prompt: "Emlakçılar için portföy, müşteri takibi ve gösterim randevu planlama mobil uygulaması oluştur"
          },
          suggestions: ["Harita görünümü ekle", "Bütçe filtresi öne çıksın"]
        };
      }
      state.messages.push({...body, role: "user", channel: "text"}, reply);
      return json(reply);
    }
    return prevFetch(input, options);
  };
})();
"""
fixture = base_fixture + "\n" + extra_fixture
OUT = ROOT / "validation/screens/v6114"
OUT.mkdir(parents=True, exist_ok=True)

MATRIX = [
    (1440, "dark"),
    (1440, "light"),
    (820, "dark"),
    (390, "dark"),
    (390, "light"),
    (320, "dark"),
]

with sync_playwright() as engine:
    for width, theme in MATRIX:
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
        expect(page.get_by_role("button", name="Dot ile konuş", exact=True)).to_be_visible()

        page.evaluate("location.hash = '#otomasyon'")
        page.wait_for_timeout(200)
        page.evaluate("dispatchEvent(new CustomEvent('gm:dot-open', {detail: {}}))")
        panel = page.get_by_role("dialog", name="Dot çalışma asistanı")
        expect(panel.get_by_role("heading", name="Ne üzerinde çalışalım?")).to_be_visible()

        tag = f"{width}-{theme}"
        # 1. Özel bağlam seçici: asla "Git8 · Yeni proje" yazmamalı, çift odak çerçevesi veya neon sarı olmamalı
        ctx_btn = panel.get_by_role("combobox", name="Kod projesi")
        expect(ctx_btn).to_contain_text("Yeni proje")
        expect(ctx_btn).to_contain_text("Stüdyo")
        assert "Git8" not in (ctx_btn.text_content() or "")
        assert page.evaluate("!getComputedStyle(document.querySelector('.gm-dot-send')).backgroundColor.includes('228, 255, 61')")

        # Hedef kartları ve boş durum
        expect(panel.get_by_role("group", name="Üretim hedefleri")).to_be_visible()
        panel.get_by_role("button", name="Uygulama Mobil & SaaS").click()
        expect(panel.get_by_role("region", name="Uygulama başlangıç seçenekleri")).to_be_visible()
        page.screenshot(path=str(OUT / f"dot-empty-{tag}.png"))
        panel.get_by_role("button", name="Uygulama Mobil & SaaS").click()

        # Bağlam listesi açılır ve yinelenen proje adlarını repo adıyla ayırır
        ctx_btn.click()
        listbox = panel.get_by_role("listbox", name="Proje ve çalışma alanı seçimi")
        expect(listbox).to_be_visible()
        expect(listbox.get_by_text("Nikocan/eczab2b-staging")).to_be_visible()
        expect(listbox.get_by_text("Nikocan/eczab2b")).to_be_visible()
        page.screenshot(path=str(OUT / f"dot-context-{tag}.png"))
        page.keyboard.press("Escape")
        expect(listbox).not_to_be_visible()
        expect(ctx_btn).to_be_focused()

        # 2. Şablon Galerisi
        panel.get_by_role("button", name="Şablonla başla").click()
        tpl_sheet = panel.get_by_role("region", name="Şablonlar")
        expect(tpl_sheet).to_be_visible()
        tpl_search = tpl_sheet.get_by_role("searchbox", name="Şablon ara")
        tpl_search.fill("Forma")
        expect(tpl_sheet.get_by_text("Forma Mağaza")).to_be_visible()
        page.screenshot(path=str(OUT / f"dot-templates-{tag}.png"))
        page.keyboard.press("Escape")
        expect(tpl_sheet).not_to_be_visible()

        # 3. Çok turlu yeni proje akışı → Blueprint kartı + Hızlı Yanıt Çipleri
        box = panel.get_by_role("textbox", name="Dot’a mesaj")
        box.focus()
        assert page.evaluate("getComputedStyle(document.querySelector('.gm-dot-composer textarea')).outlineStyle === 'none'")
        box.fill("yeni proje açıp uygulama yapmak istiyorum")
        box.press("Enter")
        log = panel.get_by_role("log", name="Dot sohbeti")
        expect(log).to_contain_text("yeni bir uygulama")
        assert "önce yeni bir proje açman gerekiyor" not in (log.text_content() or "").lower()

        box.fill("mobil olacak emlakçılar için")
        box.press("Enter")
        bp_card = panel.get_by_role("region", name="Başlangıç planı · Emlakçı Portföy & CRM")
        expect(bp_card).to_be_visible()
        expect(bp_card).to_contain_text("Portföy & İlanlar")
        expect(panel.get_by_role("group", name="Hızlı devam seçenekleri")).to_be_visible()
        expect(panel.get_by_role("button", name="Harita görünümü ekle")).to_be_visible()
        page.screenshot(path=str(OUT / f"dot-blueprint-{tag}.png"))

        # Dokunmatik / dar ekran kontrolleri
        if width <= 680:
            expect(panel.locator(".gm-dot-hint")).not_to_be_visible()
            expect(page.locator(".gm-dot-backdrop")).to_be_visible()
        if width == 390:
            small = page.evaluate("""[...document.querySelectorAll('.gm-dot button:not(.gm-dot-step)')]
              .filter(b => b.offsetParent)
              .filter(b => { const r = b.getBoundingClientRect(); return r.width < 36 || r.height < 36; })
              .map(b => (b.getAttribute('aria-label') || b.textContent.trim()) + ':' + Math.round(b.getBoundingClientRect().width) + 'x' + Math.round(b.getBoundingClientRect().height))""")
            assert not small, small

        # 4. Stüdyo'da Oluştur ile üretim başlatılır (mobilde Dot kapanır, masaüstünde Stüdyo açılır)
        bp_card.get_by_role("button", name="Stüdyo’da Oluştur").click()
        page.wait_for_function("dotQA.actions.some(a => a.kind === 'studio')", timeout=12000)

        if width == 1440:
            # Yeni sohbet ile sohbet sıfırlanır
            panel.get_by_role("button", name="Diğer seçenekler").click()
            panel.get_by_role("menuitem", name="Yeni sohbet").click()
            expect(panel.get_by_role("heading", name="Ne üzerinde çalışalım?")).to_be_visible()

        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        assert not errors, errors
        browser.close()
        print(f"{tag} · Dot v6.114.0 premium yeniden tasarım testi geçti", flush=True)
