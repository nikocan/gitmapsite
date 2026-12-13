"""End-to-end Chromium acceptance test for v7.11.0 Field Sales Studio & Control Center:
- Seeds 3 pilot reps + 10 sessions + 10 workflow demos in isolated Dev DB (GITMAPP_FIELD_QUOTE_REVIEW=1)
- Opens Desktop Control Center (#saha-merkez, 1440x900) and simulated iPad Field Studio (#saha, 834x1194 portrait & 1194x834 landscape)
- Verifies Ada Kahve live same-draft revision ("Menüye soğuk kahve ekle" v1 -> v2) appears in the open Control Center card WITHOUT closing/reloading
- Verifies pinned preview fullscreen <dialog>, orientation resilience, zero horizontal overflow, voice consent denial + manual note, offline cached demo drill, quote revision invalidation, single approval, and trial deposit QR flow
- NOTE: Chromium viewport emulation only; physical iPad Safari portrait/landscape and real microphone audio must be verified separately on device.
"""

from pathlib import Path
from playwright.sync_api import expect
from browser_support import BASE_URL, ROOT, sync_playwright
import json
import os
import re
import secrets
import shutil
import socket
import subprocess
import tempfile
import time
import urllib.request

SCREENS_DIR = ROOT / "validation" / "screens" / "v7110"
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
    with urllib.request.urlopen(req, timeout=12.0) as r:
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


def open_configured_page(browser, width, height, api_url, token, touch=False):
    context = browser.new_context(
        viewport={"width": width, "height": height},
        is_mobile=touch,
        has_touch=touch,
        reduced_motion="reduce",
    )
    context.add_init_script(f"""
      if (window.top === window) {{
        localStorage.setItem('gms_tok', {json.dumps(json.dumps(token))});
        localStorage.setItem('gms_seenVer', JSON.stringify('999'));
        localStorage.setItem('gms_vbarOff', JSON.stringify(new Date().toDateString()));
        localStorage.setItem('gms_nrSeen', 'true');
        sessionStorage.setItem('gmWelcomeGuest', '1');
      }}
    """)
    page = context.new_page()
    page.set_default_timeout(16000)
    errors = []
    page.on("pageerror", lambda exc: errors.append(f"pageerror: {exc}"))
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
    db_dir = tempfile.mkdtemp(prefix="gitmapp-v7110-")
    api_port = pick_free_port()
    api_url = f"http://127.0.0.1:{api_port}"
    admin_email = "merkez@example.test"
    env = {
        **os.environ,
        "PORT": str(api_port),
        "DB_PATH": str(Path(db_dir) / "db"),
        "API_URL": api_url,
        "SITE_URL": BASE_URL,
        "ADMIN_EMAIL": admin_email,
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
        wait_for_health(api_url)
        admin = api_json(api_url + "/api/auth/login", "POST", {"email": admin_email, "password": admin_pw})
        seed = api_json(api_url + "/api/admin/field/pilot/seed", "POST", {}, admin["token"])
        assert seed["dealsCount"] == 10, f"Expected 10 pilot deals, got {seed['dealsCount']}"
        merve_cred = next(r for r in seed["reps"] if r["code"] == "SAHA-01")
        merve = api_json(api_url + "/api/auth/login", "POST", {"email": merve_cred["email"], "password": merve_cred["password"]})

        with sync_playwright() as p:
            browser = p.chromium.launch(
                executable_path=os.getenv("CHROMIUM") or shutil.which("google-chrome") or shutil.which("chromium"),
                args=["--no-sandbox"],
            )
            try:
                # 1) Desktop Control Center (#saha-merkez)
                c_ctx, center, c_err = open_configured_page(browser, 1440, 900, api_url, admin["token"], touch=False)
                center.goto(BASE_URL + "/#saha-merkez", wait_until="domcontentloaded")
                expect(center.get_by_text("Eşzamanlı Oturum Kartları (10)")).to_be_visible()
                assert_no_horizontal_overflow(center, "desktop-control-center")
                # Open Ada Kahve card and keep it open
                center.locator(".fs-session-card", has_text="Ada Kahve").first.click()
                expect(center.get_by_text("Canlı Demo Birebir Önizleme (v1")).to_be_visible()
                center.screenshot(path=str(SCREENS_DIR / "control-center-ada-v1.png"))

                # 2) Simulated iPad Portrait (834x1194) -> Field Studio (#saha)
                f_ctx, field, f_err = open_configured_page(browser, 834, 1194, api_url, merve["token"], touch=True)
                field.goto(BASE_URL + "/#saha", wait_until="domcontentloaded")
                expect(field.get_by_text("Saha Stüdyosu · SAHA-01")).to_be_visible()
                assert_no_horizontal_overflow(field, "ipad-portrait-initial")

                # Bugün tab + Sihirli Müşteri Bulucu tab check
                field.get_by_role("tab", name=re.compile(r"^Bugün")).click()
                expect(field.get_by_text("Eğitim Provaları (3 Uygulamalı Saha Senaryosu)")).to_be_visible()
                field.get_by_role("tab", name="Sihirli Müşteri Bulucu").click()
                expect(field.get_by_text("Doğrulanabilir Gözlemler").first).to_be_visible()
                expect(field.get_by_text("Tahmini İhtiyaçlar (Görüşmede Doğrula)").first).to_be_visible()

                # Switch to Ada Kahve meeting & add cold coffee to same draft (v1 -> v2)
                field.get_by_role("tab", name=re.compile(r"^Görüşme")).click()
                field.locator(".fs-deal-card", has_text="Ada Kahve").first.click()
                field.locator(".fs-step", has_text="Canlı Dot & Demo").click()
                field.get_by_role("button", name="+ Soğuk Kahve Ekle").click()
                expect(field.get_by_text("Sabit Son Çıktı · Ada Kahve · Demo v2")).to_be_visible()
                expect(field.frame_locator('iframe[title="Müşteri canlı demo önizlemesi"]').get_by_role("button", name="Soğuk Kahveler")).to_be_visible()
                field.screenshot(path=str(SCREENS_DIR / "ipad-portrait-ada-v2.png"))

                # One-tap fullscreen <dialog> preview expand & close
                field.get_by_role("button", name="Tek Dokunuşla Büyüt").click()
                expect(field.locator("dialog.fs-modal[open]")).to_be_visible()
                field.get_by_role("button", name="Tam ekran önizlemeyi kapat").click()
                expect(field.locator("dialog.fs-modal[open]")).to_have_count(0)

                # Rotate iPad to Landscape (1194x834) -> chat & demo output stay preserved with zero overflow
                field.set_viewport_size({"width": 1194, "height": 834})
                expect(field.get_by_text("Sabit Son Çıktı · Ada Kahve · Demo v2")).to_be_visible()
                assert_no_horizontal_overflow(field, "ipad-landscape-ada-v2")
                field.screenshot(path=str(SCREENS_DIR / "ipad-landscape-ada-v2.png"))

                # 3) Verify Control Center sees Ada Kahve v2 live WITHOUT closing or reloading!
                expect(center.get_by_text("Canlı Demo Birebir Önizleme (v2")).to_be_visible(timeout=12000)
                expect(center.frame_locator('iframe[title="Merkez canlı demo önizleme"]').get_by_role("button", name="Soğuk Kahveler")).to_be_visible()
                center.screenshot(path=str(SCREENS_DIR / "control-center-ada-v2-live.png"))

                # 4) Voice consent denied -> mic disabled + manual note works
                field.get_by_role("button", name=re.compile(r"Görüşme Kartı")).click()
                field.get_by_role("button", name="Ses İzni Yok (Elle Not)").click()
                field.get_by_label("Elle görüşme notu").fill("Müşteri ses istemedi, elle not kaydedildi.")
                field.get_by_role("button", name="Notu Kaydet").click()
                field.locator(".fs-step", has_text="Canlı Dot & Demo").click()
                assert field.get_by_label("Sesli giriş").is_disabled(), "Mic button must be disabled when voice consent is denied"

                # 5) Offline drill -> ready demo opens without crash
                field.get_by_role("button", name="Çevrimdışı Prova").click()
                field.get_by_role("button", name=re.compile(r"Barkodlu Stok")).click()
                expect(field.get_by_text("Bağlantı kesildi · Çevrimdışı demo").first).to_be_visible()
                field.get_by_role("button", name="Çevrimiçine Dön").click()

                # 6) Quote accept -> Center profitability approval -> Revision invalidates -> Re-accept & Re-approve -> Trial Deposit QR
                field.get_by_role("button", name=re.compile(r"Teklif & Takip")).click()
                field.get_by_role("button", name="Müşteri kabulünü kaydet").click()
                expect(field.get_by_text("Merkez onayı bekleniyor.", exact=True)).to_be_visible()

                review = center.get_by_role("region", name="Teklif kârlılığı ve merkez kararı")
                expect(review.get_by_label("Yapay zekâ (TL)", exact=True)).to_be_visible(timeout=12000)
                for lbl, amt in [("Yapay zekâ", "50"), ("Saha ve yol", "100"), ("Geliştirme", "200"),
                                 ("Amortisman", "50"), ("Hosting ve lisans", "20"), ("Ödeme gideri", "10"), ("Komisyon", "20")]:
                    review.get_by_label(lbl + " (TL)", exact=True).fill(amt)
                review.get_by_role("button", name="Bu teklif sürümünü onayla").click()
                expect(review.get_by_text(re.compile(r"Onaylandı · Maliyet.*Marj"))).to_be_visible()

                # Price/discount change invalidates previous approval -> requires new acceptance & approval
                field.get_by_label(re.compile(r"İndirim %")).fill("10")
                field.get_by_label(re.compile(r"İndirim %")).blur()
                expect(field.get_by_text("Teklif Özeti · Sürüm 2")).to_be_visible()
                assert field.get_by_role("button", name="Ön Ödeme QR Kodu Oluştur").is_disabled()
                field.get_by_role("button", name="Müşteri kabulünü kaydet").click()
                expect(review.get_by_text("Sürüm 2")).to_be_visible(timeout=12000)
                for lbl, amt in [("Yapay zekâ", "50"), ("Saha ve yol", "100"), ("Geliştirme", "200"),
                                 ("Amortisman", "50"), ("Hosting ve lisans", "20"), ("Ödeme gideri", "10"), ("Komisyon", "20")]:
                    review.get_by_label(lbl + " (TL)", exact=True).fill(amt)
                review.get_by_role("button", name="Bu teklif sürümünü onayla").click()
                expect(review.get_by_text(re.compile(r"Onaylandı · Maliyet.*Marj"))).to_be_visible()

                # Trial deposit QR & confirm
                expect(field.get_by_role("button", name="Ön Ödeme QR Kodu Oluştur")).to_be_enabled(timeout=12000)
                field.get_by_role("button", name="Ön Ödeme QR Kodu Oluştur").click()
                expect(field.get_by_role("link", name="Deneme Ödeme Sayfasını Aç")).to_be_visible()
                field.get_by_role("button", name="Deneme ön ödemesini bildir").click()

                center.get_by_role("button", name="Yenile", exact=True).click()
                center.get_by_role("tab", name=re.compile(r"Onay & Tahsilat Kuyruğu")).click()
                center.get_by_role("button", name="Deneme tahsilatını onayla").click()
                center.get_by_role("tab", name="Ekonomi & Pilot Ölçümleri").click()
                expect(center.get_by_text("Satış Başı Toplam Edinme Maliyeti")).to_be_visible()
                center.screenshot(path=str(SCREENS_DIR / "control-center-economics.png"))

                assert c_err == [], f"Control Center JS errors: {c_err}"
                assert f_err == [], f"iPad Field Studio JS errors: {f_err}"
                print("v7.11.0 Chromium kabul provası GEÇTİ (simüle iPad dikey/yatay + masaüstü Kontrol Merkezi · Ada Kahve + 10 pilot demo)")
                c_ctx.close()
                f_ctx.close()
            finally:
                browser.close()
    finally:
        proc.terminate()
        try:
            proc.wait(timeout=5)
        except Exception:
            proc.kill()
        shutil.rmtree(db_dir, ignore_errors=True)


if __name__ == "__main__":
    main()
