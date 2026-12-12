"""End-to-end Playwright verification for v7.3.0 Personal Agent Cloud, Mobile PWA & QR, Hub Sync, Skills Loop, and Live Web Publish."""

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

SCREENS_DIR = ROOT / "validation" / "screens" / "v730"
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
    with urllib.request.urlopen(req, timeout=5.0) as r:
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
    tmp_dir = tempfile.mkdtemp(prefix="v730-qa-")
    db_path = Path(tmp_dir) / "v730.db"

    env = os.environ.copy()
    env.update({
        "PORT": str(api_port),
        "DB_PATH": str(db_path),
        "SECRET": "v730-acceptance-secret-key",
        "SITE_URL": BASE_URL,
        "API_URL": api_url,
        "CORS_EXTRA": BASE_URL,
        "PERSONAL_AGENT_TICK_MS": "0",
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
        reg = api_json(
            api_url + "/api/auth/register",
            method="POST",
            payload={
                "email": f"v730qa-{int(time.time() * 1000)}@gitmapp.test",
                "password": "TestPassword123!",
                "name": "QA Bulut Kullanıcısı",
            },
        )
        token = reg["token"]
        ag1 = api_json(api_url + "/api/dot-factory/agents", method="POST", payload={"packId": "yonetici-mail", "name": "Ajan Bir"}, token=token)["agent"]
        ag2 = api_json(api_url + "/api/dot-factory/agents", method="POST", payload={"packId": "kobi-crm-erp", "name": "Ajan İki"}, token=token)["agent"]
        print(f"[v730 QA] API={api_url}, ag1={ag1['id']}, ag2={ag2['id']}")

        with sync_playwright() as p:
            exe = os.getenv("CHROMIUM") or shutil.which("chromium") or shutil.which("google-chrome")
            launch_kw = {"headless": True}
            if exe:
                launch_kw["executable_path"] = exe
            browser = p.chromium.launch(**launch_kw)
            try:
                # 1) Desktop 1440x900 deep-link -> approved web publish -> Bulut & Mobil tab full flow
                ctx, page, errors = open_configured_page(browser, 1440, 900, api_url, token)
                try:
                    page.goto(f"{BASE_URL}/#dot-fabrika?agent={ag2['id']}", wait_until="domcontentloaded")
                    stage = page.locator(".df-stage-layout .am3-stage")
                    expect(stage).to_be_visible(timeout=15000)
                    expect(stage.locator(".am3-top-pill")).to_contain_text("Ajan İki", timeout=10000)

                    # Trigger web preview & approve -> publishes live page
                    cmd_input = stage.locator('input[aria-label="Kişisel ajanına komut veya not yaz"]')
                    cmd_input.fill("Müşterilerim için mobil teklif web sayfası yap")
                    stage.get_by_role("button", name="Gönder").click()
                    approve_btn = stage.get_by_role("button", name="Onayla ve Yayınla")
                    expect(approve_btn).to_be_visible(timeout=10000)
                    approve_btn.click()
                    expect(stage.locator(".am3-card")).to_contain_text("Canlı Yayında", timeout=10000)
                    expect(stage.get_by_role("button", name="Canlı Sayfayı Aç ↗")).to_be_visible(timeout=10000)

                    # Open Bulut, Mobil & Beceriler tab
                    page.get_by_role("tab", name="Bulut, Mobil & Beceriler").click()
                    cloud_grid = page.locator(".acm-grid")
                    expect(cloud_grid).to_be_visible(timeout=10000)

                    # QR code image rendered with non-zero dimensions
                    qr_img = cloud_grid.locator('img[alt="Ajan mobil kurulum QR kodu"]')
                    expect(qr_img).to_be_visible(timeout=10000)
                    assert qr_img.evaluate("el => el.complete && el.naturalWidth > 0"), "QR image failed to decode"

                    # Toggle PWA install guide
                    cloud_grid.get_by_role("button", name="Telefonuma Kur (PWA)").click()
                    expect(cloud_grid.get_by_text("Ana Ekrana Ekleme Adımları")).to_be_visible()

                    # Add routine & run immediately
                    cloud_grid.get_by_role("button", name="Rutin Ekle").click()
                    expect(cloud_grid.locator('[aria-label="Zamanlı bulut rutinleri"]')).to_contain_text("Sabah Brifingi & Özet", timeout=10000)
                    cloud_grid.get_by_role("button", name="Şimdi Bulutta Çalıştır").click()
                    expect(cloud_grid.get_by_text("Son Kalp Atışı:")).to_be_visible(timeout=10000)

                    # Sync with Agent Hub (#ajanlar)
                    cloud_grid.get_by_role("button", name="Ajan Merkezi ile Eşitle (#ajanlar)").click()
                    expect(cloud_grid).to_contain_text("Eşitlendi", timeout=10000)

                    # Learn skill, adopt catalog skill, anonymize & contribute
                    cloud_grid.get_by_role("button", name="İş Akışımdan Beceri Öğren").click()
                    expect(cloud_grid.get_by_role("button", name="Anonimleştirip Gitmapp'e Öner")).to_be_visible(timeout=10000)
                    cloud_grid.get_by_role("button", name="Beceriyi Ekle").click()
                    cloud_grid.get_by_role("button", name="Anonimleştirip Gitmapp'e Öner").first.click()
                    expect(cloud_grid.get_by_text("Aday İncelemede")).to_be_visible(timeout=10000)

                    # Published web pages list shows live link
                    expect(cloud_grid.get_by_role("link", name="Canlı Aç").first).to_be_visible()
                    assert_no_horizontal_overflow(page, "v730-desktop-cloud")
                    cloud_grid.scroll_into_view_if_needed()
                    page.screenshot(path=str(SCREENS_DIR / "desktop-cloud-mobile.png"), full_page=False)
                    assert not errors, f"Desktop errors: {errors}"
                    print("[v730 QA] Desktop deep-link, publish, PWA QR, cloud routines, hub sync & skills passed")
                finally:
                    ctx.close()

                # 2) Mobile 390x844
                ctx, page, errors = open_configured_page(browser, 390, 844, api_url, token)
                try:
                    page.goto(f"{BASE_URL}/#dot-fabrika?agent={ag2['id']}", wait_until="domcontentloaded")
                    expect(page.locator(".df-hero")).to_be_visible(timeout=15000)
                    page.get_by_role("tab", name="Bulut, Mobil & Beceriler").click()
                    cloud_grid = page.locator(".acm-grid")
                    expect(cloud_grid).to_be_visible(timeout=10000)
                    expect(cloud_grid.locator('img[alt="Ajan mobil kurulum QR kodu"]')).to_be_visible(timeout=10000)
                    assert_no_horizontal_overflow(page, "v730-mobile-390")
                    cloud_grid.scroll_into_view_if_needed()
                    page.screenshot(path=str(SCREENS_DIR / "mobile-390-cloud.png"), full_page=False)
                    assert not errors, f"Mobile 390 errors: {errors}"
                    print("[v730 QA] Mobile 390x844 passed")
                finally:
                    ctx.close()

                # 3) Small Mobile 320x568
                ctx, page, errors = open_configured_page(browser, 320, 568, api_url, token)
                try:
                    page.goto(f"{BASE_URL}/#dot-fabrika?agent={ag2['id']}", wait_until="domcontentloaded")
                    expect(page.locator(".df-hero")).to_be_visible(timeout=15000)
                    page.get_by_role("tab", name="Bulut, Mobil & Beceriler").click()
                    expect(page.locator(".acm-grid")).to_be_visible(timeout=10000)
                    assert_no_horizontal_overflow(page, "v730-mobile-320")
                    assert not errors, f"Mobile 320 errors: {errors}"
                    print("[v730 QA] Mobile 320x568 passed")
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
