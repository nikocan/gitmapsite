"""End-to-end Playwright acceptance test for v7.8.0:
- Prompt box inner bottom-right Live Dot trigger -> opens docked side live chat immediately
- Separate #yonetim-komuta Admin Command Studio (Chat + Reports/Presentations/Showcases/Bridge Stage)
- 1-click EczaB2B · Oti setup + live HMAC-SHA256 signed Mock Oti conversation & order approval
- Desktop (1440x900), Mobile (390x844), and Narrow Mobile (320x568) overflow + zero error checks
"""

from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import expect
from browser_support import BASE_URL, ROOT, sync_playwright
import hashlib
import hmac
import json
import os
import re
import shutil
import socket
import subprocess
import tempfile
import threading
import time
import urllib.request

SCREENS_DIR = ROOT / "validation" / "screens" / "v780"
SCREENS_DIR.mkdir(parents=True, exist_ok=True)
OTI_SECRET = "oti-v780-qa-secret"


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
    with urllib.request.urlopen(req, timeout=10.0) as r:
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
    assert dims["scrollW"] <= dims["innerW"] + 2, f"{label}: horizontal overflow ({dims['scrollW']} > {dims['innerW']})"


def start_mock_oti_server(port):
    log = []

    class OtiHandler(BaseHTTPRequestHandler):
        def log_message(self, fmt, *args):
            pass

        def do_GET(self):
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.end_headers()
            self.wfile.write(b"<!doctype html><html><body><h1>EczaB2B Oti Canli Onizleme</h1></body></html>")

        def do_POST(self):
            length = int(self.headers.get("Content-Length", "0"))
            raw = self.rfile.read(length)
            sig = self.headers.get("X-Gitmapp-Signature", "")
            expected = hmac.new(OTI_SECRET.encode("utf-8"), raw, hashlib.sha256).hexdigest()
            if sig != expected:
                self.send_response(401)
                self.send_header("Content-Type", "application/json")
                self.end_headers()
                self.wfile.write(json.dumps({"error": "Invalid HMAC signature"}).encode("utf-8"))
                return

            body = json.loads(raw.decode("utf-8"))
            log.append(body)
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.end_headers()
            req_type = body.get("type")
            if req_type == "ping":
                self.wfile.write(json.dumps({"ok": True, "assistant": "Oti", "reply": "EczaB2B Oti hazır"}).encode("utf-8"))
            elif req_type == "chat":
                self.wfile.write(json.dumps({
                    "reply": "Oti Canlı: Bugün EczaB2B'de 68 eczane siparişi işlendi, 3 kritik ilaç stoğu alarmda.",
                    "output": {
                        "kind": "report",
                        "title": "EczaB2B Canlı Raporu · Oti",
                        "subtitle": "Doğrudan HMAC imzalı köprü verisi",
                        "kpis": [
                            {"label": "Günlük Sipariş", "value": "68", "tone": "ok"},
                            {"label": "Kritik Stok", "value": "3", "tone": "warn"},
                            {"label": "Oti Durumu", "value": "Çevrimiçi", "tone": "ok"}
                        ],
                        "sections": [
                            {
                                "title": "Oti Operasyon Bulguları",
                                "items": [
                                    {"title": "İstanbul Merkez Depo", "detail": "68 sipariş %100 SLA içinde sevk edildi", "badge": "Temiz", "tone": "ok"},
                                    {"title": "Kritik Stok Alarmı", "detail": "3 kalem antibiyotik emniyet stoğunun altında", "badge": "Uyarı", "tone": "warn"}
                                ]
                            }
                        ],
                        "slides": [
                            {"title": "EczaB2B Günlük Özet", "subtitle": "Oti Canlı Köprü", "bullets": ["68 eczane siparişi işlendi", "Ortalama hazırlık: 14 dk"], "metric": {"label": "Sipariş", "value": "68"}},
                            {"title": "Kritik Stok Eylem Planı", "subtitle": "İnsan Onaylı Öneri", "bullets": ["3 ilaç kaleminde otomatik alarm eşiği önerildi", "Yönetici onayıyla tetiklenmeye hazır"], "metric": {"label": "Kritik", "value": "3"}}
                        ],
                        "charts": [
                            {
                                "title": "EczaB2B Canlı Metrikler",
                                "bars": [
                                    {"label": "Tamamlanan Sipariş", "value": 68, "max": 80, "tone": "ok"},
                                    {"label": "Kritik Alarm", "value": 3, "max": 80, "tone": "warn"}
                                ]
                            }
                        ]
                    },
                    "orderProposal": {
                        "title": "Kritik ilaç alarm eşiklerini yenile",
                        "command": "stok_alarm_yenile --kritik=15"
                    }
                }).encode("utf-8"))
            elif req_type == "order":
                self.wfile.write(json.dumps({"ok": True, "reply": f"Oti: Emir başarıyla uygulandı ({body.get('title')})."}).encode("utf-8"))
            else:
                self.wfile.write(json.dumps({"ok": True}).encode("utf-8"))

    server = ThreadingHTTPServer(("127.0.0.1", port), OtiHandler)
    t = threading.Thread(target=server.serve_forever, daemon=True)
    t.start()
    return server, log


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
    oti_port = pick_free_port()
    api_url = f"http://127.0.0.1:{api_port}"
    tmp_dir = tempfile.mkdtemp(prefix="v780-qa-")
    db_path = Path(tmp_dir) / "v780.db"
    admin_email = "admin-v780@gitmapp.test"

    oti_srv, oti_log = start_mock_oti_server(oti_port)

    env = os.environ.copy()
    env.update({
        "PORT": str(api_port),
        "DB_PATH": str(db_path),
        "ADMIN_EMAIL": admin_email,
        "SECRET": "v780-acceptance-secret-key",
        "SITE_URL": BASE_URL,
        "API_URL": api_url,
        "CORS_EXTRA": BASE_URL,
        "PERSONAL_AGENT_TICK_MS": "0",
        "CORE_FIRST_SCAN_MS": "3600000",
        "FLEET_FIRST_MS": "3600000",
        "FLEET_BRIDGE_ALLOW_LOCAL": "1",
    })

    admin_out = subprocess.check_output(
        ["node", "server/server.mjs", "create-admin"],
        cwd=str(ROOT),
        env=env,
        text=True,
    )
    m = re.search(r"Şifre:\s*(\S+)", admin_out)
    assert m, f"create-admin failed: {admin_out}"
    admin_password = m.group(1)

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
        login_res = api_json(
            api_url + "/api/auth/login",
            method="POST",
            payload={"email": admin_email, "password": admin_password},
        )
        admin_tok = login_res["token"]
        print(f"[v780 QA] API={api_url} MOCK_OTI=http://127.0.0.1:{oti_port}")

        with sync_playwright() as p:
            exe = os.getenv("CHROMIUM") or shutil.which("chromium") or shutil.which("google-chrome")
            launch_kw = {"headless": True}
            if exe:
                launch_kw["executable_path"] = exe
            browser = p.chromium.launch(**launch_kw)
            try:
                # 1) Masaüstü 1440x900: Ana sayfa Prompt Live Dot -> docked side panel açılır
                ctx, page, errors = open_configured_page(browser, 1440, 900, api_url, admin_tok)
                page.goto(f"{BASE_URL}/#ana", wait_until="domcontentloaded")
                live_dot_btn = page.locator(".home-reference-submit .gm-prompt-live-dot")
                expect(live_dot_btn).to_be_visible(timeout=12000)
                live_dot_btn.click()
                expect(page.locator(".gm-dot.is-docked")).to_be_visible(timeout=10000)
                assert_no_horizontal_overflow(page, "desktop home prompt live dot")
                page.screenshot(path=str(SCREENS_DIR / "01_home_prompt_live_dot_desktop.png"), full_page=False)

                # Docked paneli kapatıp Yönetim Komuta Stüdyosuna geç
                close_btn = page.locator('.gm-dot-head button[aria-label*="panelini kapat"]')
                close_btn.click()
                expect(page.locator(".gm-dot")).to_have_count(0, timeout=5000)

                page.goto(f"{BASE_URL}/#yonetim-komuta", wait_until="domcontentloaded")
                expect(page.locator(".gm-acs-wrap")).to_be_visible(timeout=12000)
                assert_no_horizontal_overflow(page, "desktop yonetim-komuta initial")

                # 2) Tek Tık EczaB2B · Oti kurulumu + Mock Oti HMAC köprü ayarı + Ping testi
                page.get_by_role("button", name="EczaB2B · Oti Hızlı Kur / Bağla").click()
                expect(page.locator(".gm-acs-banner")).to_be_visible(timeout=10000)
                expect(page.get_by_label("Doğrudan Köprü URL")).to_be_visible(timeout=8000)

                page.get_by_label("Doğrudan Köprü URL").fill(f"http://127.0.0.1:{oti_port}/oti/bridge")
                page.get_by_label("Uygulama URL").fill(f"http://127.0.0.1:{oti_port}")
                page.get_by_label("Köprü gizli anahtarı").fill(OTI_SECRET)
                page.get_by_label("Köprü kipi").select_option("direct")
                page.get_by_role("button", name="Köprüyü Kaydet").click()
                page.wait_for_timeout(300)
                page.get_by_role("button", name="Köprüyü Test Et (Ping)").click()
                page.wait_for_timeout(400)

                # 3) Oti'ye soru sor -> canlı yanıt, rapor sahnesi & insan onayı kartı
                page.get_by_label("Yönetim komuta mesajı").fill("Bugünün satış ve sipariş özetini raporla")
                page.get_by_role("button", name="Komutu gönder").click()
                expect(page.locator(".gm-acs-log")).to_contain_text("68 eczane siparişi", timeout=10000)
                expect(page.locator(".gm-acs-wrap")).to_contain_text("EczaB2B Canlı Raporu · Oti", timeout=10000)
                expect(page.locator(".gm-acs-approval")).to_be_visible(timeout=10000)
                page.screenshot(path=str(SCREENS_DIR / "02_admin_command_eczab2b_report_desktop.png"), full_page=False)

                # Bekleyen emri onayla -> Mock Oti sunucusuna imzalı 'order' gider
                page.locator(".gm-acs-approval").get_by_role("button", name="Onayla ve Gönder").click()
                expect(page.locator(".gm-acs-approval")).to_have_count(0, timeout=10000)

                # 4) Sunumlar sekmesi -> slayt gezinimi & Gösterimler sekmesi
                page.get_by_role("tab", name="Sunumlar").click()
                expect(page.locator(".gm-acs-slide")).to_be_visible(timeout=8000)
                expect(page.locator(".gm-acs-slide")).to_contain_text("Slayt 1 / 2")
                page.get_by_role("button", name="Sonraki →").click()
                expect(page.locator(".gm-acs-slide")).to_contain_text("Slayt 2 / 2")
                page.screenshot(path=str(SCREENS_DIR / "03_admin_command_presentations_desktop.png"), full_page=False)

                page.get_by_role("tab", name="Gösterimler").click()
                expect(page.locator(".gm-acs-bars")).to_be_visible(timeout=8000)

                # 5) Yönetim Komuta Composer içindeki Canlı Dot butonu -> sağda docked Oti sohbetini açar
                page.locator(".gm-acs-composer .gm-prompt-live-dot").click()
                expect(page.locator(".gm-dot.is-docked")).to_be_visible(timeout=10000)
                expect(page.locator(".gm-dot-engine-badge.is-fleet")).to_contain_text("EczaB2B")
                page.screenshot(path=str(SCREENS_DIR / "04_admin_command_side_live_dot_desktop.png"), full_page=False)

                assert any(x.get("type") == "order" for x in oti_log), f"Expected signed order call on mock Oti server, got: {oti_log}"
                assert not errors, f"Desktop errors found: {errors}"
                ctx.close()

                # 6) Mobil 390x844 & Dar Mobil 320x568 overflow/render kontrolleri
                for vw, vh, fname in [(390, 844, "05_admin_command_mobile_390.png"), (320, 568, "06_admin_command_mobile_320.png")]:
                    m_ctx, m_page, m_errors = open_configured_page(browser, vw, vh, api_url, admin_tok)
                    m_page.goto(f"{BASE_URL}/#yonetim-komuta", wait_until="domcontentloaded")
                    expect(m_page.locator(".gm-acs-wrap")).to_be_visible(timeout=12000)
                    m_page.wait_for_timeout(300)
                    assert_no_horizontal_overflow(m_page, f"mobile {vw}x{vh} yonetim-komuta")
                    m_page.screenshot(path=str(SCREENS_DIR / fname), full_page=False)
                    assert not m_errors, f"Mobile {vw} errors: {m_errors}"
                    m_ctx.close()

                print("[v780 QA] PASS: Prompt Live Dot + Yönetim Komuta + EczaB2B Oti HMAC bridge & mobile layouts verified cleanly!")
            finally:
                browser.close()
    finally:
        oti_srv.shutdown()
        oti_srv.server_close()
        srv.terminate()
        try:
            srv.wait(timeout=5)
        except Exception:
            srv.kill()
        shutil.rmtree(tmp_dir, ignore_errors=True)


if __name__ == "__main__":
    main()
