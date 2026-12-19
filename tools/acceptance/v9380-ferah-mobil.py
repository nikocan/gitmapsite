#!/usr/bin/env python3
"""Gitmapp v9.38.0 Ferah mobil kabuk — telefon (390x844) Chromium kabul provası.
Ağ yok: /api uçları sahte, React/ReactDOM/htm GIT8_CDN_DIR'den. Tarayıcı: GIT8_CHROMIUM (yoksa Playwright Chromium).
Not: Chromium iPhone simülasyonudur; fiziksel iPhone Safari ayrıca doğrulanmalıdır.
Kullanım: GIT8_CDN_DIR=/yol/vendor GIT8_CHROMIUM=/usr/bin/google-chrome python3 tools/acceptance/v9380-ferah-mobil.py
"""
import json, mimetypes, os
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
VENDOR = Path(os.environ["GIT8_CDN_DIR"])
OUT = ROOT / "validation" / "screens" / "v9380"
OUT.mkdir(parents=True, exist_ok=True)
ORIGIN = "http://127.0.0.1:8880"
USER = {"id": "qa", "name": "QA", "credits": 200, "verified": True, "admin": True, "role": "admin"}
NOTES = [{"id": f"n{i}", "title": t, "body": "Kullanıcı Gönder düğmesine bastığında hata oluşuyor; tekrar adımları doğrulanacak.", "tags": ["studio", "hata"]}
         for i, t in enumerate(["Prompt gönderimde hata", "Onayın gerekiyor", "SLA uyarısı"])]
COUNTS = {"projects": 80, "webPages": 31, "apps": 49, "published": 12, "documents": 41, "notes": 23, "prs": 57, "works": 231,
          "mailUnread": 6, "mailUrgent": 2, "connectorsConnected": 7, "connectorsTotal": 12, "skills": 64}
DECK = {"id": "d1", "title": "Canlı Çalışma Özeti", "slides": [{"badge": "Genel Bakış", "title": "Çalışma alanında toplam resim",
        "metrics": [{"label": "Toplam varlık", "value": "231"}, {"label": "Aktif alanlar", "value": "14"}], "bullets": ["Stok & Sipariş yayında"]}]}
MODELS = {"platform": [{"id": "gpt-5.4-mini", "tier": "hizli", "credits": 1}, {"id": "gpt-5.5", "tier": "guclu", "credits": 3}],
          "byok": [], "default": "", "tiers": {}}


def api(path):
    if path in ("/api/auth/me", "/api/me"): return {"user": USER}
    if path == "/api/health": return {"ok": True, "ai": True}
    if path in ("/api/ai/models", "/api/models"): return MODELS
    if path.endswith("/dot/inventory"): return {"counts": COUNTS, "skills": {"platform": [], "custom": []}}
    if path.endswith("/dot/presentations"): return {"presentations": [DECK]}
    if "notes" in path: return {"items": NOTES, "notes": NOTES}
    if path == "/api/ai/plan": return "SSE", {"t": "done", "plan": "- Stok listesini kur\n- Sipariş ekranını ekle", "kind": "app"}
    if path in ("/api/ai/generate", "/api/ai/copilot"):
        return "SSE", {"t": "done", "reply": "Hazır.", "html": "<!doctype html><html lang=tr><head><meta charset=utf-8><meta name=viewport content=\"width=device-width,initial-scale=1\"><title>Stok</title><style>body{font-family:system-ui;margin:0;padding:16px}main{max-width:40rem;margin:auto}.c{border:1px solid #ddd;border-radius:14px;padding:14px;margin:10px 0}</style></head><body><main><h1>Stok & Sipariş</h1><div class=c><b>Ürün hareketi</b><p>Eldeki adet 186</p></div><div class=c><b>Satılan</b><p>420 adet</p></div></main></body></html>"}
    return {"items": [], "apps": [], "projects": [], "messages": [], "providers": [], "jobs": [], "tasks": [], "reminders": [], "notes": [], "repos": []}


def handler(route):
    u = urlparse(route.request.url)
    if u.scheme in ("blob", "data"): return route.continue_()
    if u.hostname == "unpkg.com": return route.fulfill(path=str(VENDOR / Path(u.path).name), content_type="application/javascript")
    if f"{u.scheme}://{u.netloc}" != ORIGIN: return route.fulfill(status=200, body="")
    if u.path == "/config.js": return route.fulfill(content_type="application/javascript", body="window.GMS_CONFIG={api:location.origin};")
    if u.path.startswith("/api/"):
        res = api(u.path)
        if isinstance(res, tuple): return route.fulfill(content_type="text/event-stream", body="data: " + json.dumps(res[1]) + "\n\n")
        return route.fulfill(content_type="application/json", body=json.dumps(res))
    local = (ROOT / ("index.html" if u.path == "/" else u.path.lstrip("/"))).resolve()
    if str(local).startswith(str(ROOT)) and local.is_file() and u.path != "/sw.js":
        return route.fulfill(path=str(local), content_type=mimetypes.guess_type(str(local))[0] or "application/octet-stream")
    return route.fulfill(status=404, body="")


INIT = """if (window.top === window) { localStorage.gms_seenVer='"999"'; localStorage.gms_tok='"qa"'; localStorage.gms_nrSeen='true';
 sessionStorage.gmWelcomeGuest='1'; localStorage.setItem('gm:shellAccent', '"%s"'); }"""
NO_SCROLL_X = "()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth"


def click_label(page, prefix):
    page.evaluate("""p=>{const all=[...document.querySelectorAll('button')].filter(x=>(x.getAttribute('aria-label')||'').startsWith(p));
      (all.find(x=>x.getClientRects().length)||all[0]).click()}""", prefix)


def run(theme, accent):
    kw = {"executable_path": os.environ["GIT8_CHROMIUM"]} if os.environ.get("GIT8_CHROMIUM") else {}
    with sync_playwright() as p:
        browser = p.chromium.launch(args=["--no-sandbox"], **kw)
        ctx = browser.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True, device_scale_factor=1)
        ctx.route("**/*", handler)
        ctx.add_init_script(INIT % accent)
        page = ctx.new_page(); errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(ORIGIN + "/#ana"); page.wait_for_timeout(1500)
        page.evaluate("t=>GitmappSpectrum.setTheme(t)", theme); page.wait_for_timeout(2500)
        tag = f"{theme}-{accent}"
        assert page.evaluate(NO_SCROLL_X), "ana sayfada yatay taşma"

        # İstem kutusu: ses düğmesi görünür (kontrast), gönderle aynı boyut, uzun metinde kırpma yok
        def lum(c):
            v = [int(x) / 255 for x in c[c.index("(") + 1:c.index(")")].split(",")[:3]]
            v = [x / 12.92 if x <= .03928 else ((x + .055) / 1.055) ** 2.4 for x in v]
            return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]
        def ratio(a, b):
            la, lb = sorted([lum(a), lum(b)], reverse=True); return (la + .05) / (lb + .05)
        SLOT = """()=>{const b=[...document.querySelectorAll('.main .prompt-editor-actions [data-action-slot]')].find(e=>e.getClientRects().length);
          const c=getComputedStyle(b),r=b.getBoundingClientRect();return {slot:b.dataset.actionSlot,w:Math.round(r.width),h:Math.round(r.height),bg:c.backgroundColor,fg:c.color}}"""
        v = page.evaluate(SLOT)
        assert v["slot"] == "voice" and v["w"] == 40 and v["h"] == 40 and ratio(v["bg"], v["fg"]) >= 4.5, v
        ta = page.locator(".main textarea:visible").first; ta.click()
        page.keyboard.type("Kafem için masa ve adisyon uygulaması, stok takibi ve garson ekranı da olsun"); page.wait_for_timeout(400)
        sv = page.evaluate(SLOT)
        assert sv["slot"] == "send" and sv["w"] == 40 and ratio(sv["bg"], sv["fg"]) >= 3, sv
        clip = page.evaluate("()=>{const t=[...document.querySelectorAll('.main textarea')].find(e=>e.getClientRects().length);return [t.scrollHeight-t.clientHeight,t.scrollTop]}")
        assert clip[0] <= 1 and clip[1] == 0, ("istem metni kırpıldı", clip)
        page.screenshot(path=str(OUT / f"composer-{tag}.png"))
        ta.fill(""); page.wait_for_timeout(300)

        # Sol menü: ikon kutusu saydam, seçili yazıda ışık animasyonu
        page.mouse.click(28, 27); page.wait_for_timeout(1200)
        mod = page.evaluate("""()=>{const on=document.querySelector('.sv3-mod.on'); if(!on) return null;
          const ico=getComputedStyle(on.querySelector('.sv3-mod-ico')), lab=getComputedStyle(on.querySelector('.sv3-mod-label'));
          const other=getComputedStyle(document.querySelector('.sv3-mod:not(.on) .sv3-mod-ico'));
          return {otherBg:other.backgroundColor, anim:lab.animationName, clip:lab.webkitBackgroundClip||lab.backgroundClip}}""")
        assert mod and mod["otherBg"] in ("rgba(0, 0, 0, 0)", "transparent"), mod
        assert mod["anim"] == "gm-ferah-shine" and mod["clip"] == "text", mod
        page.screenshot(path=str(OUT / f"menu-{tag}.png"))
        page.keyboard.press("Escape"); page.mouse.click(380, 420); page.wait_for_timeout(500)

        # Depo seçici temaya uyar ve ekrana sığar
        click_label(page, "Çalışılan depolar"); page.wait_for_timeout(900)
        pop = page.evaluate("""()=>{const p=document.querySelector('.gm-mrepo-popover'),r=p.getBoundingClientRect();
          return {bg:getComputedStyle(p).backgroundColor, fg:getComputedStyle(p.querySelector('.gm-mrepo-title-row strong')).color, l:r.left, r:r.right}}""")
        assert pop["bg"] != pop["fg"] and pop["l"] >= 0 and pop["r"] <= 390, pop
        if theme == "light": assert pop["bg"] != "rgb(17, 22, 34)", pop
        page.screenshot(path=str(OUT / f"repo-{tag}.png"))
        page.keyboard.press("Escape"); page.mouse.click(200, 120); page.wait_for_timeout(400)

        # Model seçici: Gopilot görünür, diğerleri kapalı
        click_label(page, "Dil modeli seç"); page.wait_for_timeout(800)
        assert page.evaluate("()=>{const d=document.querySelector('.gpt-more');return !!d&&!d.open}"), "Diğer modeller kapalı olmalı"
        page.screenshot(path=str(OUT / f"model-{tag}.png"))
        page.keyboard.press("Escape"); page.wait_for_timeout(300)

        # Oti Yönetim Sahnesi: tek sütun, taşma yok, başlık düğmeleri ikon ve adlı
        for view in ["ozet", "notlar", "sunum", "envanter"]:
            page.evaluate("v=>dispatchEvent(new CustomEvent('gm:dot-stage',{detail:{view:v}}))", view); page.wait_for_timeout(1100)
            st = page.evaluate("""()=>{const b=document.querySelector('.gm-dot-stage-body'), small=document.querySelector('.gm-dot-stage-brand small'),
               acts=document.querySelector('.gm-dot-stage-head-acts');
               return {cw:b.clientWidth, sw:b.scrollWidth, overlap: small.getBoundingClientRect().right > acts.getBoundingClientRect().left + 1,
                 names:[...acts.querySelectorAll('button')].map(x=>x.getAttribute('aria-label')), h:Math.max(...[...acts.querySelectorAll('button')].map(x=>x.offsetHeight))}}""")
            assert st["sw"] <= st["cw"], (view, st)
            assert not st["overlap"], (view, st)
            assert all(st["names"]) and st["h"] >= 36, (view, st)
            assert page.evaluate(NO_SCROLL_X), view
            page.screenshot(path=str(OUT / f"stage-{view}-{tag}.png"))
        page.keyboard.press("Escape"); page.wait_for_timeout(400)
        page.goto(ORIGIN + "/#ana"); page.wait_for_timeout(3000)

        # Stüdyo çalışma çubuğu: tek satır, hızlı araçlar menüde, cihaz düğmeleri gizli
        ta = page.locator(".main textarea:visible").first; ta.fill("Stok ve sipariş uygulaması"); ta.press("Enter"); page.wait_for_timeout(6000)
        page.get_by_role("button", name="Hemen Kullan").click(timeout=15000); page.wait_for_timeout(1500)
        page.evaluate("()=>window.__gmStudio.openView('preview')"); page.wait_for_timeout(1500)
        bar = page.evaluate("""()=>{const v=s=>[...document.querySelectorAll(s)].filter(e=>e.getClientRects().length);
          return {quick:v('.studio-quick-actions').length, devices:v('.stage-devices > button[aria-label$="görünümü"]').length,
            barH:document.querySelector('.studio-workspace-bar').getBoundingClientRect().height}}""")
        assert bar["quick"] == 0 and bar["devices"] == 0 and bar["barH"] <= 64, bar
        page.locator(".studio-phone-more > details > summary").first.click(); page.wait_for_timeout(600)
        items = page.evaluate("()=>[...document.querySelectorAll('.studio-phone-more details[open] button')].map(b=>[b.textContent.trim(),Math.round(b.getBoundingClientRect().width)])")
        names = [n for n, _ in items]
        assert "Tasarımı düzenle" in names and "Plan ve dağıtım" in names, names
        assert min(w for _, w in items) >= 150, items
        assert page.evaluate(NO_SCROLL_X), "Stüdyo yatay taşma"
        page.screenshot(path=str(OUT / f"studio-menu-{tag}.png"))
        assert not errors, errors
        browser.close()
        print("✓", tag)


for theme, accent in [("light", "sapphire"), ("dark", "amber"), ("light", "amber")]:
    run(theme, accent)
print("v9.38.3 ferah mobil provası geçti")
