#!/usr/bin/env python3
"""Gitmapp v8.10.0 Saha Özel Tam-Ekran Stüdyosu ve Kontrol Merkezi Chromium kabul provası.
Not: Chromium tablet/masaüstü viewport simülasyonudur; fiziksel iPad Safari + gerçek mikrofon değildir.
"""
import json, os, re, secrets, shutil, socket, subprocess, tempfile, time, urllib.request
from pathlib import Path
from browser_support import BASE_URL, ROOT, sync_playwright

OUT = ROOT / "validation" / "screens" / "v8100"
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
    tmp = tempfile.mkdtemp(prefix="gm-v8100-")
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
            browser = p.chromium.launch(headless=True)

            # 1) Saha Temsilcisi (Merve) — girişte doğrudan özel tam-ekran #saha stüdyosuna düşer!
            ctx_rep, page, rep_errors = open_page(browser, 1194, 834, api_url, merve_tok, touch=True)
            page.goto(BASE_URL, wait_until="domcontentloaded")
            page.wait_for_selector(".fs-wrap.is-dedicated", timeout=15000)
            page.wait_for_selector(".fs-canvas-stage iframe", timeout=15000)

            # Geniş canlı tuval kontrolü (yatay iPad'de >= %60 genişlik ve >= %72 yükseklik)
            metrics = page.evaluate("""() => {
                const stage = document.querySelector('.fs-canvas-stage');
                const r = stage.getBoundingClientRect();
                return {
                    w: r.width, h: r.height, vw: window.innerWidth, vh: window.innerHeight,
                    overflow: document.documentElement.scrollWidth - window.innerWidth
                };
            }""")
            assert metrics["overflow"] <= 2, f"iPad yatay taşma: {metrics}"
            assert metrics["w"] >= metrics["vw"] * 0.60, f"Canlı tuval yeterince geniş değil: {metrics}"
            assert metrics["h"] >= metrics["vh"] * 0.72, f"Canlı tuval yeterince yüksek değil: {metrics}"

            # Ada Kahve seç → canlı ses onayı (doğrudan stüdyodan) → soğuk kahve revizyonu
            ada_opt = page.locator("select.fs-deal-picker option", has_text="Ada Kahve").first.get_attribute("value")
            page.locator("select.fs-deal-picker").select_option(ada_opt)
            page.wait_for_timeout(500)
            page.screenshot(path=str(OUT / "ipad-landscape-studio.png"))

            page.get_by_role("button", name="Ses Onayı Verildi").click()
            page.wait_for_timeout(400)
            page.get_by_role("button", name=re.compile("Menüye soğuk kahve ekle")).click()
            page.wait_for_timeout(800)
            iframe_html = page.locator(".fs-canvas-viewport iframe").get_attribute("srcdoc") or ""
            assert "soğuk kahve" in iframe_html.lower(), "Soğuk kahve canlı önizlemeye yansımadı"

            # Müşteri Telefonunda Aç (QR) diyalogu
            page.get_by_role("button", name="Telefonunda Aç (QR)").click()
            page.wait_for_selector("dialog.is-qr-dialog[open]", timeout=5000)
            page.screenshot(path=str(OUT / "ipad-share-qr.png"))
            page.locator("dialog.is-qr-dialog button[aria-label='QR penceresini kapat']").click()

            # %100 Temiz Müşteri Sunumu
            page.get_by_role("button", name="Müşteri Sunumu").click()
            page.wait_for_selector(".fs-wrap.is-customer", timeout=5000)
            assert page.locator(".fs-voice-dock").count() == 0, "Müşteri sunumunda temsilci paneli gizli olmalı"
            page.screenshot(path=str(OUT / "ipad-customer-presentation.png"))
            page.get_by_role("button", name="Temsilci Moduna Dön").click()

            # iPad Dikey (834x1194) taşma kontrolü
            page.set_viewport_size({"width": 834, "height": 1194})
            page.wait_for_timeout(400)
            ov_port = page.evaluate("() => document.documentElement.scrollWidth - window.innerWidth")
            assert ov_port <= 2, f"iPad dikey taşma: {ov_port}"
            page.screenshot(path=str(OUT / "ipad-portrait-studio.png"))

            # 2) Yönetici Saha Kontrol Merkezi (1440x900)
            ctx_adm, adm, adm_errors = open_page(browser, 1440, 900, api_url, admin_tok, touch=False)
            adm.goto(BASE_URL + "#saha-merkez", wait_until="domcontentloaded")
            adm.wait_for_selector(".fs-session-card", timeout=15000)
            adm.locator(".fs-session-card", has_text="Ada Kahve").first.click()
            adm.wait_for_selector("text=Stüdyo Projesine Aktar", timeout=8000)
            adm.screenshot(path=str(OUT / "desktop-control-center.png"))

            all_err = rep_errors + adm_errors
            assert not all_err, f"Tarayıcı JS hataları: {all_err}"
            ctx_rep.close()
            ctx_adm.close()
            browser.close()
        print(f"v8.10.0 Chromium kabul provası GEÇTİ (tuval {int(metrics['w'])}x{int(metrics['h'])} / {metrics['vw']}x{metrics['vh']} · 0 JS hatası · 0 taşma)")
    finally:
        proc.terminate()
        try:
            proc.wait(timeout=5)
        except Exception:
            proc.kill()
        shutil.rmtree(tmp, ignore_errors=True)


if __name__ == "__main__":
    main()
