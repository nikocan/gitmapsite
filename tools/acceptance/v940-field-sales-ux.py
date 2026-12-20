#!/usr/bin/env python3
"""Gitmapp v9.4.0 Saha Satış Ferah Ekran Tasarımı ve Eksik Giderme Chromium kabul provası.
Not: Chromium tablet/masaüstü viewport simülasyonudur; fiziksel iPad Safari + gerçek mikrofon değildir.
"""
import json, os, re, secrets, shutil, socket, subprocess, tempfile, time, urllib.request
from pathlib import Path
from browser_support import BASE_URL, ROOT, sync_playwright

OUT = ROOT / "validation" / "screens" / "v940"
OUT.mkdir(parents=True, exist_ok=True)


def pick_free_port():
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def api_json(url, method="GET", body=None, token=None):
    data = json.dumps(body).encode("utf-8") if body is not None else None
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    req = urllib.request.Request(url, data=data, headers=headers, method=method)
    with urllib.request.urlopen(req, timeout=15) as r:
        return json.loads(r.read().decode("utf-8"))


def wait_health(api_url):
    deadline = time.time() + 15
    while time.time() < deadline:
        try:
            if api_json(api_url + "/api/health").get("ok"):
                return
        except Exception:
            time.sleep(0.15)
    raise RuntimeError("API sunucusu hazır olmadı")


def open_page(browser, width, height, api_url, token, touch=False):
    ctx = browser.new_context(
        viewport={"width": width, "height": height},
        is_mobile=touch,
        has_touch=touch,
        reduced_motion="reduce",
    )
    ctx.add_init_script(f"""
      if (window.top === window) {{
        localStorage.setItem('gms_tok', {json.dumps(json.dumps(token))});
        localStorage.setItem('gms_seenVer', JSON.stringify('999'));
        localStorage.setItem('gms_vbarOff', JSON.stringify(new Date().toDateString()));
        localStorage.setItem('gms_nrSeen', 'true');
        sessionStorage.setItem('gmWelcomeGuest', '1');
      }}
    """)
    page = ctx.new_page()
    page.set_default_timeout(16000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    if os.getenv("BROWSER_LIB"):
        libs = Path(os.environ["BROWSER_LIB"])
        page.route("https://unpkg.com/**", lambda route: route.fulfill(
            path=libs / route.request.url.split("/")[-1], content_type="application/javascript",
        ))
    page.route(
        "**/config.js*",
        lambda route: route.fulfill(
            status=200,
            content_type="application/javascript",
            body=f"window.GMS_CONFIG = {{ api: {json.dumps(api_url)} }};",
        ),
    )
    return ctx, page, errors


def main():
    tmp = tempfile.mkdtemp(prefix="gm-v940-")
    api_port = pick_free_port()
    api_url = f"http://127.0.0.1:{api_port}"
    env = {
        **os.environ,
        "PORT": str(api_port),
        "DB_PATH": str(Path(tmp) / "db"),
        "API_URL": api_url,
        "SITE_URL": BASE_URL,
        "ADMIN_EMAIL": "merkez@gitmapp.test",
        "SECRET": secrets.token_hex(32),
        "GITMAPP_FIELD_QUOTE_REVIEW": "1",
        "CORE_FIRST_SCAN_MS": "3600000",
        "FLEET_FIRST_MS": "3600000",
    }
    server_js = str(ROOT / "server" / "server.mjs")
    out = subprocess.check_output(["node", server_js, "create-admin"], env=env, text=True)
    admin_pw = re.search(r"Şifre:\s*(\S+)", out).group(1)
    proc = subprocess.Popen(["node", server_js], env=env, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)

    try:
        wait_health(api_url)
        admin_tok = api_json(f"{api_url}/api/auth/login", "POST", {"email": env["ADMIN_EMAIL"], "password": admin_pw})["token"]
        seeded = api_json(f"{api_url}/api/admin/field/pilot/seed", "POST", {}, admin_tok)
        merve = next(r for r in seeded["reps"] if r["code"] == "SAHA-01")
        merve_tok = api_json(f"{api_url}/api/auth/login", "POST", {"email": merve["email"], "password": merve["password"]})["token"]

        with sync_playwright() as p:
            browser = p.chromium.launch(headless=True, executable_path=os.getenv("CHROMIUM") or shutil.which("chromium"))

            # 1) Saha Temsilcisi — iPad Yatay (1194x834)
            ctx_rep, page, rep_errors = open_page(browser, 1194, 834, api_url, merve_tok, touch=True)
            page.goto(BASE_URL, wait_until="domcontentloaded")
            page.wait_for_selector(".fs-wrap.is-dedicated", timeout=15000)
            page.wait_for_selector(".fs-canvas-stage iframe", timeout=15000)

            # Üst çubukta Müşteri Sunumu 1194px içinde kesilmeden görünür ve önizleme şeridi tek satır olmalı
            bar_check = page.evaluate("""() => {
                const bar = document.querySelector('.fs-studio-bar');
                const pres = Array.from(bar.querySelectorAll('button')).find(b => b.textContent.includes('Müşteri Sunumu'));
                const pRect = pres ? pres.getBoundingClientRect() : null;
                const prevBar = document.querySelector('.fs-preview-bar');
                const prevRect = prevBar ? prevBar.getBoundingClientRect() : null;
                const wrapRect = document.querySelector('.fs-wrap.is-dedicated').getBoundingClientRect();
                return {
                    barOverflow: bar.scrollWidth - bar.clientWidth,
                    presRight: pRect ? pRect.right : 9999,
                    vw: window.innerWidth,
                    prevHeight: prevRect ? prevRect.height : 999,
                    wrapLeft: wrapRect.left,
                };
            }""")
            assert bar_check["wrapLeft"] <= 1, f"Sol boşluk kaldı: {bar_check}"
            assert bar_check["presRight"] <= bar_check["vw"] + 1, f"Müşteri Sunumu kesildi: {bar_check}"
            assert bar_check["prevHeight"] <= 64, f"Önizleme şeridi tek satır değil: {bar_check}"

            ada_opt = page.locator("select.fs-deal-picker option", has_text="Ada Kahve").first.get_attribute("value")
            page.locator("select.fs-deal-picker").select_option(ada_opt)
            page.wait_for_timeout(500)
            page.screenshot(path=str(OUT / "ipad-studio.png"))

            # 10 Hazır Şablon Galerisi modalı + çevrimiçi şablon uygulama (curDeal ReferenceError regresyonu)
            page.locator(".fs-plus-btn").click()
            page.get_by_role("menuitem", name="10 Hazır Şablon").click()
            page.wait_for_selector("dialog.is-gallery-dialog[open]", timeout=5000)
            page.screenshot(path=str(OUT / "ipad-gallery.png"))
            before_ver = api_json(f"{api_url}/api/field/deals/{ada_opt}", token=merve_tok)["deal"]["demoVersion"]
            page.locator("dialog.is-gallery-dialog .fs-gallery-card button").nth(1).click()
            page.wait_for_selector("dialog.is-gallery-dialog[open]", state="hidden", timeout=8000)
            after_ver = api_json(f"{api_url}/api/field/deals/{ada_opt}", token=merve_tok)["deal"]["demoVersion"]
            assert after_ver == before_ver + 1, f"Hazır şablon sunucuda yeni sürüm üretmedi: {before_ver} -> {after_ver}"

            # + Yeni Müşteri modalı + otomatik başlangıç demosu (autoDemo=true)
            page.get_by_role("button", name="Yeni", exact=True).click()
            page.wait_for_selector("dialog.is-form-dialog[open]", timeout=5000)
            page.locator("dialog.is-form-dialog input[name='customerName']").fill("Vega Pastanesi")
            page.locator("dialog.is-form-dialog input[name='contactName']").fill("Selin Kaya")
            page.locator("dialog.is-form-dialog textarea[name='brief']").fill("Günlük taze pasta ön siparişi")
            page.locator("dialog.is-form-dialog form.fs-dialog-form button[type='submit']").click()
            page.wait_for_selector("dialog.is-form-dialog[open]", state="hidden", timeout=8000)
            page.wait_for_timeout(500)
            vega_html = page.locator(".fs-canvas-viewport iframe").get_attribute("srcdoc") or ""
            assert "vega pastanesi" in vega_html.lower(), "autoDemo ile başlangıç demosu hemen açılmadı"

            # Müşteri geçişinde eski form verisinin kalmaması (key fix) + Görüşme Kartı not akışı
            page.get_by_role("tab", name="Görüşme", exact=True).click()
            page.wait_for_timeout(300)
            assert page.locator("#ed-contact").input_value() == "Selin Kaya", "Yeni müşteri yetkili alanı bekleniyordu"
            page.screenshot(path=str(OUT / "ipad-gorusme.png"))
            page.locator("select.fs-deal-picker").select_option(ada_opt)
            page.wait_for_timeout(400)
            page.get_by_role("tab", name="Görüşme", exact=True).click()
            page.wait_for_timeout(300)
            assert page.locator("#ed-contact").input_value() != "Selin Kaya", "Müşteri değişince eski yetkili adı kaldı!"

            # Bugün sekmesi arama & filtre + ekran görüntüsü
            page.get_by_role("tab", name=re.compile(r"^Bugün")).click()
            page.wait_for_timeout(300)
            page.get_by_role("textbox", name="Müşteri veya oturum ara").fill("Vega")
            page.wait_for_timeout(200)
            assert page.locator(".fs-deal-card", has_text="Vega Pastanesi").count() >= 1
            page.get_by_role("textbox", name="Müşteri veya oturum ara").fill("")
            page.screenshot(path=str(OUT / "ipad-today.png"))

            # Teklif sekmesi + Yazdır / Özeti Kopyala düğmeleri
            page.get_by_role("tab", name="Teklif", exact=True).click()
            page.wait_for_timeout(300)
            page.get_by_role("button", name="Yazdır / PDF").wait_for()
            page.get_by_role("button", name="Özeti Kopyala").wait_for()
            page.screenshot(path=str(OUT / "ipad-quote.png"))

            # iPad Dikey (834x1194)
            page.get_by_role("tab", name="Stüdyo", exact=True).click()
            page.set_viewport_size({"width": 834, "height": 1194})
            page.wait_for_timeout(400)
            ov_port = page.evaluate("() => document.documentElement.scrollWidth - window.innerWidth")
            assert ov_port <= 2, f"iPad dikey taşma: {ov_port}"
            page.screenshot(path=str(OUT / "ipad-portrait.png"))
            ctx_rep.close()

            # 2) Yönetici Saha Kontrol Merkezi (1440x900)
            ctx_adm, adm, adm_errors = open_page(browser, 1440, 900, api_url, admin_tok, touch=False)
            adm.goto(BASE_URL + "#saha-merkez", wait_until="domcontentloaded")
            adm.wait_for_selector(".fs-session-card", timeout=15000)

            # Canlı arama (?q=Ada)
            adm.locator("#flt-q").fill("Ada")
            adm.wait_for_timeout(600)
            assert adm.locator(".fs-session-card").count() == 1, "Kontrol Merkezi ?q=Ada filtresi çalışmadı"
            adm.locator("#flt-q").fill("")
            adm.wait_for_timeout(600)

            # Ada Kahve seç + 4 sekmeli ayrıntı paneli
            adm.locator(".fs-session-card", has_text="Ada Kahve").first.click()
            adm.wait_for_selector("text=Canlı Demo Birebir Önizleme", timeout=8000)
            adm.screenshot(path=str(OUT / "desktop-control-center.png"))
            adm.get_by_role("tab", name=re.compile("Teklif & Kârlılık")).click()
            adm.wait_for_timeout(200)
            adm.get_by_role("tab", name=re.compile("Sürüm & AI")).click()
            adm.wait_for_timeout(200)
            adm.get_by_role("tab", name="İzinli Destek & Notlar").click()
            adm.wait_for_timeout(200)

            # Ekip & Ayarlar → Paket Fiyatları Yönetimi
            adm.get_by_role("tab", name="Ekip & Ayarlar").click()
            adm.wait_for_selector("text=Paket Fiyatları Yönetimi", timeout=5000)
            adm.screenshot(path=str(OUT / "desktop-control-ekip.png"))

            all_err = rep_errors + adm_errors
            assert not all_err, f"Tarayıcı JS hataları: {all_err}"
            ctx_adm.close()
            browser.close()

        print(f"v9.4.0 Chromium UX kabul provası GEÇTİ (Müşteri Sunumu sağ={int(bar_check['presRight'])}/{bar_check['vw']} · önizleme bar={int(bar_check['prevHeight'])}px · 0 JS hatası · 0 taşma)")
    finally:
        proc.terminate()
        try:
            proc.wait(timeout=5)
        except Exception:
            proc.kill()
        shutil.rmtree(tmp, ignore_errors=True)


if __name__ == "__main__":
    main()
