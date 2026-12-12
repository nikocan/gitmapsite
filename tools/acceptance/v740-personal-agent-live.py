"""End-to-end Playwright verification for v7.4.0 Smart Problem Solver, Live Connectors Auto-Wire, and Admin Skill Queue Promotion."""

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

SCREENS_DIR = ROOT / "validation" / "screens" / "v740"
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
    tmp_dir = tempfile.mkdtemp(prefix="v740-qa-")
    db_path = Path(tmp_dir) / "v740.db"
    admin_email = "admin-v740@gitmapp.test"

    env = os.environ.copy()
    env.update({
        "PORT": str(api_port),
        "DB_PATH": str(db_path),
        "ADMIN_EMAIL": admin_email,
        "SECRET": "v740-acceptance-secret-key",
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
    m_pw = re.search(r"Şifre:\s*(\S+)", admin_out)
    assert m_pw, f"Could not parse create-admin password from output: {admin_out}"
    admin_pw = m_pw.group(1)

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
                "email": f"v740qa-{int(time.time() * 1000)}@gitmapp.test",
                "password": "TestPassword123!",
                "name": "QA Canlı Ajan Kullanıcısı",
            },
        )
        user_tok = reg["token"]
        admin_login = api_json(
            api_url + "/api/auth/login",
            method="POST",
            payload={"email": admin_email, "password": admin_pw},
        )
        admin_tok = admin_login["token"]

        ag = api_json(
            api_url + "/api/dot-factory/agents",
            method="POST",
            payload={"packId": "yonetici-mail", "name": "Canlı Ajan"},
            token=user_tok,
        )["agent"]
        print(f"[v740 QA] API={api_url}, ag={ag['id']}")

        with sync_playwright() as p:
            exe = os.getenv("CHROMIUM") or shutil.which("chromium") or shutil.which("google-chrome")
            launch_kw = {"headless": True}
            if exe:
                launch_kw["executable_path"] = exe
            browser = p.chromium.launch(**launch_kw)
            try:
                # 1) Desktop 1440x900: Sorun Çözücü -> Mobil Çözüm Sayfası Yap -> Onayla ve Yayınla
                #    + Bulut, Mobil & Beceriler: Bağdaştırıcıları Otomatik Eşle + Beceri Öner
                ctx, page, errors = open_configured_page(browser, 1440, 900, api_url, user_tok)
                try:
                    page.goto(f"{BASE_URL}/#dot-fabrika?agent={ag['id']}", wait_until="domcontentloaded")
                    stage = page.locator(".df-stage-layout .am3-stage")
                    expect(stage).to_be_visible(timeout=15000)

                    stage.get_by_role("button", name="Sorun Çözücü").click()
                    a2ui_card = stage.locator(".am3-card")
                    expect(a2ui_card).to_contain_text("Akıllı Sorun Çözücü", timeout=10000)

                    a2ui_card.get_by_role("button", name="Mobil Çözüm Sayfası Yap").click()
                    approve_btn = stage.get_by_role("button", name="Onayla ve Yayınla")
                    expect(approve_btn).to_be_visible(timeout=10000)
                    approve_btn.click()
                    expect(a2ui_card).to_contain_text("Canlı Yayında", timeout=10000)

                    assert_no_horizontal_overflow(page, "v740-solver-desktop")
                    stage.scroll_into_view_if_needed()
                    page.screenshot(path=str(SCREENS_DIR / "01-solver-desktop.png"), full_page=False)

                    # Switch to Bulut, Mobil & Beceriler -> Auto-wire live connectors + Learn & contribute skill
                    page.get_by_role("tab", name="Bulut, Mobil & Beceriler").click()
                    cloud_grid = page.locator(".acm-grid")
                    expect(cloud_grid).to_be_visible(timeout=10000)

                    conn_card = cloud_grid.locator('article[aria-label="Otomatik Bağdaştırıcı ve Canlı Senkron Merkezi"]')
                    expect(conn_card).to_be_visible(timeout=10000)
                    expect(conn_card).to_contain_text("Posta Bağlanmadı")
                    conn_card.get_by_role("button", name="Bağdaştırıcıları Otomatik Eşle").click()
                    expect(conn_card).to_contain_text("2 İş Modülü", timeout=10000)

                    cloud_grid.get_by_role("button", name="İş Akışımdan Beceri Öğren").click()
                    contrib_btn = cloud_grid.get_by_role("button", name="Anonimleştirip Gitmapp'e Öner").first
                    expect(contrib_btn).to_be_visible(timeout=10000)
                    contrib_btn.click()
                    expect(cloud_grid.get_by_text("Aday İncelemede")).to_be_visible(timeout=10000)

                    assert not errors, f"Desktop errors: {errors}"
                    print("[v740 QA] Desktop Problem Solver, Publish, Auto-Wire & Skill Contribute passed")
                finally:
                    ctx.close()

                # 2) Mobile 390x844: Otomatik Bağdaştırıcı & Canlı Senkron Merkezi
                ctx, page, errors = open_configured_page(browser, 390, 844, api_url, user_tok)
                try:
                    page.goto(f"{BASE_URL}/#dot-fabrika?agent={ag['id']}", wait_until="domcontentloaded")
                    expect(page.locator(".df-hero")).to_be_visible(timeout=15000)
                    page.get_by_role("tab", name="Bulut, Mobil & Beceriler").click()
                    conn_card = page.locator('article[aria-label="Otomatik Bağdaştırıcı ve Canlı Senkron Merkezi"]')
                    expect(conn_card).to_be_visible(timeout=10000)
                    expect(conn_card).to_contain_text("2 İş Modülü", timeout=10000)
                    conn_card.scroll_into_view_if_needed()
                    assert_no_horizontal_overflow(page, "v740-connectors-mobile")
                    page.screenshot(path=str(SCREENS_DIR / "02-connectors-mobile.png"), full_page=False)
                    assert not errors, f"Mobile 390 errors: {errors}"
                    print("[v740 QA] Mobile 390x844 Live Connectors passed")
                finally:
                    ctx.close()

                # 3) Admin Desktop 1440x900: #beceri-avcisi Kişisel Ajanlardan Önerilen Beceriler -> Onayla ve Kataloğa Al
                ctx, page, errors = open_configured_page(browser, 1440, 900, api_url, admin_tok)
                try:
                    page.goto(f"{BASE_URL}/#beceri-avcisi", wait_until="domcontentloaded")
                    queue_heading = page.get_by_role("heading", name="Kişisel Ajanlardan Önerilen Beceriler")
                    expect(queue_heading).to_be_visible(timeout=15000)
                    queue_box = queue_heading.locator("..")
                    expect(queue_box).to_contain_text("İncelemede", timeout=10000)
                    queue_box.get_by_role("button", name="Onayla ve Kataloğa Al").first.click()
                    expect(queue_box).to_contain_text("Yayında", timeout=10000)

                    skills_resp = api_json(api_url + "/api/skills")
                    assert any(s["id"].startswith("pa-") for s in skills_resp.get("skills", [])), "Promoted personal-agent skill not found in GET /api/skills"

                    queue_box.scroll_into_view_if_needed()
                    assert_no_horizontal_overflow(page, "v740-admin-skill-queue")
                    page.screenshot(path=str(SCREENS_DIR / "03-admin-skill-queue.png"), full_page=False)
                    assert not errors, f"Admin Skill Queue errors: {errors}"
                    print("[v740 QA] Admin Skill Queue approval & catalog promotion passed")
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
