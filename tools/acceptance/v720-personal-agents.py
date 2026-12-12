"""End-to-end Playwright verification for v7.2.0 Kişisel Ajanlar (3B + A2UI + Wizard + Adaptive Pack)."""

from pathlib import Path
from playwright.sync_api import expect
from browser_support import BASE_URL, ROOT, sync_playwright
import json
import os
import shutil
import socket
import subprocess
import tempfile
import time
import urllib.request

SCREENS_DIR = ROOT / "validation" / "screens" / "v720"
SCREENS_DIR.mkdir(parents=True, exist_ok=True)


def pick_free_port():
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def wait_for_health(api_url, timeout_s=15.0):
    deadline = time.time() + timeout_s
    while time.time() < deadline:
        try:
            with urllib.request.urlopen(api_url + "/api/health", timeout=1.5) as r:
                if r.status == 200:
                    data = json.loads(r.read().decode("utf-8"))
                    if data.get("ok"):
                        return data
        except Exception:
            time.sleep(0.15)
    raise RuntimeError("Local API server did not become healthy in time")


def register_test_user(api_url):
    payload = json.dumps({
        "email": f"v720qa-{int(time.time() * 1000)}@gitmapp.test",
        "password": "TestPassword123!",
        "name": "QA Kişisel Ajan"
    }).encode("utf-8")
    req = urllib.request.Request(
        api_url + "/api/auth/register",
        data=payload,
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=5.0) as r:
        data = json.loads(r.read().decode("utf-8"))
    assert data.get("token"), "Expected auth token from /api/auth/register"
    return data["token"], data["user"]


def assert_no_horizontal_overflow(page, label):
    dims = page.evaluate("() => ({ scrollW: document.documentElement.scrollWidth, innerW: window.innerWidth })")
    assert dims["scrollW"] <= dims["innerW"] + 1, f"{label}: horizontal overflow ({dims['scrollW']} > {dims['innerW']})"


def open_configured_page(browser, width, height, api_url, token=None):
    is_mobile = width <= 420
    context = browser.new_context(
        viewport={"width": width, "height": height},
        is_mobile=is_mobile,
        has_touch=is_mobile,
        reduced_motion="reduce",
    )
    if token:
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
    tmp_dir = tempfile.mkdtemp(prefix="v720-qa-")
    db_path = Path(tmp_dir) / "v720.db"

    env = os.environ.copy()
    env.update({
        "PORT": str(api_port),
        "DB_PATH": str(db_path),
        "SECRET": "v720-acceptance-secret-key",
        "SITE_URL": BASE_URL,
        "API_URL": api_url,
        "CORS_EXTRA": BASE_URL,
    })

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
        token, user = register_test_user(api_url)
        print(f"[v720 QA] Live API healthy at {api_url}, user={user['email']}")

        with sync_playwright() as p:
            exe = os.getenv("CHROMIUM") or shutil.which("chromium") or shutil.which("google-chrome")
            launch_kw = {"headless": True}
            if exe:
                launch_kw["executable_path"] = exe
            browser = p.chromium.launch(**launch_kw)
            try:
                # 1) Guest desktop (1440x900) on #dot-fabrika + #ekosistem
                ctx, page, errors = open_configured_page(browser, 1440, 900, api_url)
                try:
                    page.goto(f"{BASE_URL}/#dot-fabrika", wait_until="domcontentloaded")
                    expect(page.locator("header, nav").get_by_text("Kişisel Ajanlar").first).to_be_visible(timeout=15000)

                    promo = page.locator(".am3-promo")
                    expect(promo).to_be_visible(timeout=15000)
                    expect(promo.locator("canvas.am3-canvas")).to_be_visible()

                    # Atmosphere switch
                    promo.get_by_role("button", name="Safir").click()
                    expect(promo.locator(".am3-stage[data-atmosphere='safir']")).to_be_visible()

                    # Card deck Prev/Next arrows on default scenario 0 (2 cards)
                    promo.locator('button[aria-label="Sonraki kart"]').click()
                    expect(promo).to_contain_text("Toplantı Kararları")
                    expect(promo).to_contain_text("2 / 2")
                    promo.locator('button[aria-label="Önceki kart"]').click()
                    expect(promo).to_contain_text("Bugünün Öncelikli Postaları")
                    expect(promo).to_contain_text("1 / 2")

                    # Scenario switch
                    promo.get_by_role("button", name="Yeni ürünüm için Nano Banana").click()
                    expect(promo).to_contain_text("Yeni Ürün Lansman & Teklif Sayfası")
                    assert_no_horizontal_overflow(page, "guest-desktop-promo")

                    # 4-step Discovery Wizard
                    page.get_by_role("tab", name="İhtiyaç Sihirbazı").click()
                    wizard = page.locator(".am3-wizard")
                    expect(wizard).to_be_visible()
                    wizard.locator("#am3-goal-input").fill("Butik pastane için sipariş ve stok takibi")
                    wizard.get_by_role("button", name="İhtiyacı Analiz Et").click()
                    expect(wizard.get_by_role("button", name="İhtiyacı Analiz Et")).to_be_enabled(timeout=10000)
                    assert wizard.locator(".am3-chip").count() >= 4, "Expected discovery question & quick goal chips"
                    expect(wizard.locator(".am3-phone-shell .am3-card")).to_be_visible()
                    assert_no_horizontal_overflow(page, "guest-desktop-wizard")

                    # #ekosistem showcase
                    page.goto(f"{BASE_URL}/#ekosistem", wait_until="domcontentloaded")
                    expect(page.locator(".am3-promo")).to_be_visible(timeout=15000)
                    assert_no_horizontal_overflow(page, "guest-desktop-ekosistem")
                    assert not errors, f"Guest desktop errors: {errors}"
                    print("[v720 QA] Guest desktop (#dot-fabrika & #ekosistem) passed")
                finally:
                    ctx.close()

                # 2) Authenticated desktop (1440x900) on #dot-fabrika
                ctx, page, errors = open_configured_page(browser, 1440, 900, api_url, token=token)
                try:
                    page.goto(f"{BASE_URL}/#dot-fabrika", wait_until="domcontentloaded")
                    expect(page.locator(".df-hero")).to_be_visible(timeout=15000)

                    # Ready Pack adaptive install flow
                    page.get_by_role("tab", name="Hazır Paketler").click()
                    pack_card = page.locator(".am3-pack-grid .am3-pack-card").first
                    expect(pack_card).to_be_visible()
                    pack_card.get_by_role("button", name="İndir & Şekillendir").click()

                    dlg = page.get_by_role("dialog", name="Kurulumda Şekillenen Ajan")
                    expect(dlg).to_be_visible()
                    dlg.get_by_role("button", name="Safir").click()
                    dlg.get_by_role("button", name="Devam Et: Otomatik Bağdaştırıcılar").click()
                    dlg.get_by_role("button", name="Devam Et: Kimlik & Başlat").click()
                    dlg.get_by_role("button", name="Hızlı Stilize Maskot (Ücretsiz)").click()
                    expect(dlg.locator("img[alt='Üretilen ajan kimliği']")).to_be_visible()
                    dlg.get_by_role("button", name="Ajanımı Başlat").click()

                    # Live 3D stage appears
                    expect(page.locator(".df-stage-layout")).to_be_visible(timeout=15000)
                    stage = page.locator(".df-stage-layout .am3-stage")
                    expect(stage).to_be_visible()
                    expect(stage.locator("canvas.am3-canvas")).to_be_visible()
                    expect(stage.locator(".am3-proactive-pill")).to_be_visible(timeout=10000)

                    # Record command via text bar
                    cmd_input = stage.locator('input[aria-label="Kişisel ajanına komut veya not yaz"]')
                    cmd_input.fill("18.500 TL sunucu gideri kaydet")
                    stage.get_by_role("button", name="Gönder").click()
                    expect(stage.locator(".am3-card")).to_contain_text("18.500", timeout=10000)
                    expect(stage.locator(".fs-dot-feed")).to_contain_text("18.500 TL sunucu gideri kaydet")

                    # Web preview command triggers approval gate
                    cmd_input.fill("Müşterilerim için mobil teklif web sayfası yap")
                    stage.get_by_role("button", name="Gönder").click()
                    approve_btn = stage.get_by_role("button", name="Onayla ve Yayınla")
                    expect(approve_btn).to_be_visible(timeout=10000)
                    assert_no_horizontal_overflow(page, "auth-desktop-stage")
                    stage.scroll_into_view_if_needed()
                    page.screenshot(path=str(SCREENS_DIR / "desktop-stage.png"), full_page=False)

                    # Approve web draft -> confirmation card with live link button
                    approve_btn.click()
                    expect(stage.locator(".am3-card")).to_contain_text("Canlı Yayında", timeout=10000)
                    expect(stage.get_by_role("button", name="Canlı Sayfayı Aç ↗")).to_be_visible(timeout=10000)
                    assert not errors, f"Auth desktop errors: {errors}"
                    print("[v720 QA] Auth desktop stage + adaptive pack + approvals passed")
                finally:
                    ctx.close()

                # 3) Authenticated mobile (390x844) on #dot-fabrika
                ctx, page, errors = open_configured_page(browser, 390, 844, api_url, token=token)
                try:
                    page.goto(f"{BASE_URL}/#dot-fabrika", wait_until="domcontentloaded")
                    stage = page.locator(".df-stage-layout .am3-stage")
                    expect(stage).to_be_visible(timeout=15000)
                    expect(stage.locator("canvas.am3-canvas")).to_be_visible()
                    assert_no_horizontal_overflow(page, "auth-mobile-390-stage")
                    stage.scroll_into_view_if_needed()
                    page.screenshot(path=str(SCREENS_DIR / "mobile-390-stage.png"), full_page=False)

                    # Open installer modal on 390px mobile
                    page.get_by_role("tab", name="Hazır Paketler").click()
                    page.locator(".am3-pack-grid .am3-pack-card").first.get_by_role("button", name="İndir & Şekillendir").click()
                    dlg = page.get_by_role("dialog", name="Kurulumda Şekillenen Ajan")
                    expect(dlg).to_be_visible()
                    box = dlg.bounding_box()
                    assert box and box["width"] <= 390, f"Installer dialog exceeded mobile width: {box}"
                    assert_no_horizontal_overflow(page, "auth-mobile-390-setup")
                    page.screenshot(path=str(SCREENS_DIR / "mobile-390-setup.png"), full_page=False)
                    assert not errors, f"Mobile 390 errors: {errors}"
                    print("[v720 QA] Mobile 390x844 stage & adaptive setup passed")
                finally:
                    ctx.close()

                # 4) Guest small mobile (320x568) on #dot-fabrika
                ctx, page, errors = open_configured_page(browser, 320, 568, api_url)
                try:
                    page.goto(f"{BASE_URL}/#dot-fabrika", wait_until="domcontentloaded")
                    expect(page.locator(".df-hero")).to_be_visible(timeout=15000)
                    page.get_by_role("tab", name="İhtiyaç Sihirbazı").click()
                    wizard = page.locator(".am3-wizard")
                    expect(wizard.locator("#am3-goal-input")).to_be_visible(timeout=10000)
                    assert_no_horizontal_overflow(page, "guest-mobile-320-wizard")
                    wizard.scroll_into_view_if_needed()
                    page.screenshot(path=str(SCREENS_DIR / "mobile-320-wizard.png"), full_page=False)
                    assert not errors, f"Mobile 320 errors: {errors}"
                    print("[v720 QA] Mobile 320x568 wizard passed")
                finally:
                    ctx.close()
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
