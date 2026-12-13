"""End-to-end Playwright verification for v7.7.0 Personal Agent Phone Studio, 5 Ready Mobile UIs & 1-Step Beginner Autopilot."""

from pathlib import Path
from playwright.sync_api import expect
from browser_support import BASE_URL, ROOT, sync_playwright
import json
import os
import re
import shutil
import socket
import subprocess
import tempfile
import time
import urllib.request

SCREENS_DIR = ROOT / "validation" / "screens" / "v770"
SCREENS_DIR.mkdir(parents=True, exist_ok=True)


def pick_free_port():
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def api_json(url, method="GET", payload=None, token=None):
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    req = urllib.request.Request(
        url,
        data=json.dumps(payload).encode("utf-8") if payload is not None else None,
        headers=headers,
        method=method,
    )
    with urllib.request.urlopen(req, timeout=8.0) as r:
        return json.loads(r.read().decode("utf-8"))


def wait_for_health(api_url, timeout_s=15.0):
    deadline = time.time() + timeout_s
    while time.time() < deadline:
        try:
            data = api_json(api_url + "/api/health")
            if data.get("ok"):
                return data
        except Exception:
            time.sleep(0.15)
    raise RuntimeError("Local API server did not become healthy in time")


def assert_no_horizontal_overflow(page, label):
    dims = page.evaluate("() => ({ scrollW: document.documentElement.scrollWidth, innerW: window.innerWidth })")
    assert dims["scrollW"] <= dims["innerW"] + 1, f"{label}: horizontal overflow ({dims['scrollW']} > {dims['innerW']})"


def open_configured_page(browser, width, height, api_url, token):
    is_mobile = width <= 420
    context = browser.new_context(
        viewport={"width": width, "height": height},
        is_mobile=is_mobile,
        has_touch=is_mobile,
        reduced_motion="reduce",
        accept_downloads=True,
    )
    context.add_init_script(f"window.localStorage.setItem('gms_tok', {json.dumps(json.dumps(token))});")
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda exc: errors.append(f"pageerror: {exc}"))

    def on_console(msg):
        if msg.type == "error":
            text = msg.text or ""
            if "favicon" in text.lower():
                return
            errors.append(f"console.error: {text}")

    page.on("console", on_console)
    page.route(
        "**/config.js*",
        lambda route: route.fulfill(
            status=200,
            content_type="application/javascript",
            body=f"window.GMS_CONFIG = {{ api: {json.dumps(api_url)} }};",
        ),
    )
    return context, page, errors


def main():
    api_port = pick_free_port()
    api_url = f"http://127.0.0.1:{api_port}"
    tmp_dir = tempfile.mkdtemp(prefix="v770-qa-")
    db_path = Path(tmp_dir) / "v770.db"
    admin_email = "admin-v770@gitmapp.test"

    env = os.environ.copy()
    env.update({
        "PORT": str(api_port),
        "DB_PATH": str(db_path),
        "ADMIN_EMAIL": admin_email,
        "SECRET": "v770-acceptance-secret-key",
        "SITE_URL": BASE_URL,
        "API_URL": api_url,
        "CORS_EXTRA": BASE_URL,
        "PERSONAL_AGENT_TICK_MS": "0",
        "CORE_FIRST_SCAN_MS": "3600000",
        "FLEET_FIRST_MS": "3600000",
    })

    admin_out = subprocess.check_output(
        ["node", "server/server.mjs", "create-admin"],
        cwd=str(ROOT),
        env=env,
        text=True,
    )
    assert re.search(r"Şifre:\s*(\S+)", admin_out), f"create-admin failed: {admin_out}"

    srv = subprocess.Popen(
        ["node", "server/server.mjs"],
        cwd=str(ROOT),
        env=env,
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
    )

    try:
        wait_for_health(api_url)
        reg = api_json(
            api_url + "/api/auth/register",
            method="POST",
            payload={
                "email": f"v770qa-{int(time.time() * 1000)}@gitmapp.test",
                "password": "TestPassword123!",
                "name": "QA Acemi Kullanıcı",
            },
        )
        user_tok = reg["token"]
        print(f"[v770 QA] API={api_url}")

        with sync_playwright() as p:
            exe = os.getenv("CHROMIUM") or shutil.which("chromium") or shutil.which("google-chrome")
            launch_kw = {"headless": True}
            if exe:
                launch_kw["executable_path"] = exe
            browser = p.chromium.launch(**launch_kw)
            try:
                # 1) Desktop 1440x900: Tek Seferde Acemi Otopilot -> Telefon Uygulaması & Arayüz Sekmesi -> 5 Şablon + Evrim + İndirme
                ctx, page, errors = open_configured_page(browser, 1440, 900, api_url, user_tok)
                page.goto(f"{BASE_URL}/#dot-fabrika", wait_until="domcontentloaded")
                expect(page.locator(".aps-autopilot-bar")).to_be_visible(timeout=12000)
                assert_no_horizontal_overflow(page, "desktop dot-fabrika autopilot")

                goal_input = page.get_by_label("Kişisel ajanın ne iş yapsın?")
                goal_input.fill("Saha satış, teklif ve hızlı QR tahsilat asistanı kur")
                page.get_by_role("button", name="Tek Seferde Kur").click()

                # Otopilot sonrası otomatik 'telefon' sekmesine geçmeli ve canlı telefon önizlemesi görünmeli
                expect(page.locator(".aps-studio-grid")).to_be_visible(timeout=12000)
                expect(page.locator(".aps-tpl-card")).to_have_count(5)
                expect(page.locator(".aps-phone-bezel .gm-mob-screen")).to_be_visible()
                assert_no_horizontal_overflow(page, "desktop phone studio")
                page.screenshot(path=str(SCREENS_DIR / "01-desktop-autopilot-phone-studio.png"), full_page=False)

                # Doğal dille telefon arayüzü evrimi ("Gündüz sade yap" + "Hızlı Tahsilat düğmesi ekle")
                evolve_input = page.get_by_label("Telefon arayüzünü doğal dille geliştir")
                evolve_input.fill("Gündüz sade yap ve Hızlı Tahsilat düğmesi ekle")
                page.get_by_role("button", name="Uygula").click()

                screen = page.locator(".aps-phone-bezel .gm-mob-screen")
                expect(screen).to_have_attribute("data-ui-template", "gunduz-sade", timeout=10000)
                expect(screen).to_have_attribute("data-surface-theme", "light")
                expect(screen.get_by_role("button", name="Hızlı Tahsilat")).to_be_visible()
                page.screenshot(path=str(SCREENS_DIR / "02-desktop-evolved-light-ui.png"), full_page=False)

                # Canlı telefon içi Gemini görünümleri arası geçiş (Asistan / Posta / Akış)
                nav_tabs = screen.locator(".gm-mob-seg .gm-mob-seg-btn")
                expect(nav_tabs).to_have_count(3)
                nav_tabs.nth(1).click()
                expect(screen.locator(".gm-mail-filters")).to_be_visible()
                nav_tabs.nth(2).click()
                expect(screen.get_by_text("Arka Plan Otomasyonu")).to_be_visible()

                # HTML indirme düğmesi yok; imzalı Android APK indir ve iOS profili bağlantısını doğrula
                assert page.get_by_role("button", name=re.compile(r"\.html", re.I)).count() == 0
                with page.expect_download(timeout=10000) as dl_info:
                    page.get_by_role("link", name="Android Uygulamasını İndir (.apk)").click()
                assert dl_info.value.suggested_filename.endswith(".apk")
                dl_path = Path(dl_info.value.path())
                apk_bytes = dl_path.read_bytes()
                assert apk_bytes[:4] == b"PK\x03\x04", "Downloaded APK must be a ZIP archive"
                ios_link = page.get_by_role("link", name="iPhone / iPad Profili (.mobileconfig)")
                expect(ios_link).to_be_visible()
                assert "/download/ios.mobileconfig" in (ios_link.get_attribute("href") or "")

                assert not errors, f"Desktop errors: {errors}"
                ctx.close()

                # 2) Mobile 390x844: Tam Ekran Mobil/PWA Modu (?kaynak=pwa)
                ctx_m, page_m, errors_m = open_configured_page(browser, 390, 844, api_url, user_tok)
                page_m.goto(f"{BASE_URL}/#dot-fabrika?kaynak=pwa", wait_until="domcontentloaded")
                expect(page_m.locator(".aps-standalone-root .gm-mob-screen")).to_be_visible(timeout=12000)
                expect(page_m.locator(".aps-standalone-root .gm-mob-screen")).to_have_attribute("data-ui-template", "gunduz-sade")
                assert_no_horizontal_overflow(page_m, "mobile 390x844 standalone pwa")
                page_m.screenshot(path=str(SCREENS_DIR / "03-mobile-390-standalone-pwa.png"), full_page=False)
                assert not errors_m, f"Mobile 390 errors: {errors_m}"
                ctx_m.close()

                # 3) Small Mobile 320x568: Telefon Stüdyosu ve Otopilot taşmasız sığar
                ctx_xs, page_xs, errors_xs = open_configured_page(browser, 320, 568, api_url, user_tok)
                page_xs.goto(f"{BASE_URL}/#dot-fabrika?sekme=telefon", wait_until="domcontentloaded")
                expect(page_xs.locator(".aps-autopilot-bar")).to_be_visible(timeout=12000)
                expect(page_xs.locator(".aps-studio-grid")).to_be_visible(timeout=12000)
                assert_no_horizontal_overflow(page_xs, "mobile 320x568 phone studio")
                page_xs.screenshot(path=str(SCREENS_DIR / "04-mobile-320-phone-studio.png"), full_page=False)
                assert not errors_xs, f"Mobile 320 errors: {errors_xs}"
                ctx_xs.close()

                print("[v770 QA] ALL PLAYWRIGHT CHECKS PASSED")
            finally:
                browser.close()
    finally:
        srv.terminate()
        try:
            srv.wait(timeout=5)
        except Exception:
            srv.kill()
        shutil.rmtree(tmp_dir, ignore_errors=True)


if __name__ == "__main__":
    main()
