#!/usr/bin/env python3
"""Gitmapp v9.5.0 Saha Satış Sektör Katmanları, Oto Yedek Parça AI, Keşfet / Görsel / URL Stil Klonlama & Premium Vitrinler Chromium kabul provası.
Not: Chromium iPad yatay (1194x834) viewport simülasyonudur; fiziksel iPad Safari ayrıca doğrulanmalıdır.
"""
import base64, json, os, re, secrets, shutil, socket, sqlite3, subprocess, tempfile, time, urllib.request
from pathlib import Path
from browser_support import BASE_URL, ROOT, sync_playwright

OUT = ROOT / "validation" / "screens" / "v950"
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
    tmp = tempfile.mkdtemp(prefix="gm-v950-")
    api_port = pick_free_port()
    api_url = f"http://127.0.0.1:{api_port}"
    db_file = Path(tmp) / "db"
    env = {
        **os.environ,
        "PORT": str(api_port),
        "DB_PATH": str(db_file),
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

        # Keşfet'te 1 herkese açık + 1 başkasına ait gizli uygulama ekle (SQLite)
        con = sqlite3.connect(str(db_file))
        admin_id = con.execute("SELECT id FROM users WHERE email=?", (env["ADMIN_EMAIL"],)).fetchone()[0]
        con.execute(
            """INSERT OR REPLACE INTO apps(id, owner_id, title, slug, description, category, emoji, color, html, status, listed, downloads, opens, created, updated)
               VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
            (
                "app-kesfet-oto", admin_id, "Sanayi Hızlı Teklif Portalı", "sanayi-hizli-teklif",
                "Keşfet'te herkese açık B2B parça sipariş portalı", "sanayi", "⚙️", "#0f4c81",
                "<!doctype html><html><body style='font-family:sans-serif;padding:24px'><h1>Sanayi Hızlı Teklif Portalı</h1><p>Keşfet’ten taslağa başarıyla içeri alındı.</p></body></html>",
                "published", 1, 88, 210, "2026-12-16 10:00:00", "2026-12-16 10:00:00",
            ),
        )
        con.execute(
            """INSERT OR REPLACE INTO apps(id, owner_id, title, slug, description, category, emoji, color, html, status, listed, downloads, opens, created, updated)
               VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
            (
                "app-gizli-admin", admin_id, "Gizli İç Taslak", "gizli-ic-taslak",
                "Asla saha temsilcisine görünmemeli", "ozel", "🔒", "#111827",
                "<!doctype html><html><body><h1>GİZLİ</h1></body></html>",
                "draft", 0, 0, 0, "2026-12-16 10:00:00", "2026-12-16 10:00:00",
            ),
        )
        con.commit()
        con.close()

        tiny_png_path = Path(tmp) / "referans-katalog.png"
        tiny_png_path.write_bytes(base64.b64decode(
            "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="
        ))

        with sync_playwright() as p:
            browser = p.chromium.launch(headless=True, executable_path=os.getenv("CHROMIUM") or shutil.which("chromium"))
            ctx, page, errors = open_page(browser, 1194, 834, api_url, merve_tok, touch=True)
            page.goto(BASE_URL, wait_until="domcontentloaded")
            page.wait_for_selector(".fs-wrap.is-dedicated", timeout=15000)
            page.wait_for_selector(".fs-plus-btn", timeout=15000)

            # 1) Tek dokunuşla Oto Yedek Parça AI Asistanı amiral gemisi uygulamasını aç
            page.locator(".fs-plus-btn").click()
            page.locator(".fs-plus-item", has_text="Oto Parça AI").click()
            page.wait_for_timeout(900)
            frame = page.frame_locator(".fs-canvas-stage iframe")
            frame.locator("text=AI Parça Asistanı").first.wait_for(timeout=10000)

            # Canlı AI Asistan etkileşimi: "Passat ön fren" sor → öneriyi teklif sepetine ekle
            frame.locator("#ai-q").fill("Passat ön fren")
            frame.locator("#ai-form button[type='submit']").click()
            frame.locator(".ai-msg.bot", has_text="Ön Fren Balata").first.wait_for(timeout=8000)
            frame.locator(".ai-msg.bot button[data-add]").first.click()
            cart_total = frame.locator("#c-tot").text_content()
            assert cart_total and cart_total.strip() != "0,00 ₺", f"Sepet güncellenmedi: {cart_total}"
            page.screenshot(path=str(OUT / "01-oto-parca-ai-ipad.png"))

            # 2) Tasarım Stüdyosu Merkezi: Premium Vitrinler (6) + GitHub Tasarım İlkeleri
            page.locator(".fs-plus-btn").click()
            page.locator(".fs-plus-item", has_text="Premium vitrinler").click()
            page.wait_for_selector("dialog.fs-modal.is-hub-dialog[open]", timeout=10000)
            assert page.locator("dialog.is-hub-dialog .fs-gallery-card").count() == 5, "Öne çıkan + 5 diğer = 6 vitrin görünmeli"
            page.locator("dialog.is-hub-dialog details summary").click()
            page.wait_for_timeout(200)
            page.screenshot(path=str(OUT / "02-premium-hub-ipad.png"))

            # 3) Sektör Katmanları (8) sekmesi
            page.locator("#fs-hub-tab-sektor").click()
            page.wait_for_selector("text=Uygulama Kullanım Katmanları (4 Katman)", timeout=8000)
            page.locator("dialog.is-hub-dialog button", has_text="Sağlık, Diş, Klinik").click()
            page.wait_for_selector("text=Görüşmede Sorulacak Altın Sorular", timeout=8000)
            page.screenshot(path=str(OUT / "03-sektor-katmanlari-ipad.png"))

            # 4) Keşfet'ten İçeri Al: herkese açık görünür, gizli görünmez, tek tıkla 0 ₺ içeri alınır
            page.locator("#fs-hub-tab-kesfet").click()
            page.wait_for_selector("text=Sanayi Hızlı Teklif Portalı", timeout=10000)
            assert page.locator("dialog.is-hub-dialog", has_text="Gizli İç Taslak").count() == 0, "Başkasının gizli taslağı listelenmemeli!"
            page.locator("dialog.is-hub-dialog .fs-gallery-card", has_text="Sanayi Hızlı Teklif Portalı").locator("button", has_text="Taslağa İçeri Al").click()
            page.wait_for_timeout(800)
            assert not page.locator("dialog.fs-modal.is-hub-dialog[open]").count(), "İçe aktarım sonrası modal kapanmalı"
            frame.locator("h1", has_text="Sanayi Hızlı Teklif Portalı").wait_for(timeout=10000)

            # 5) Görselden Üret: örnek PNG yükle ve canlı uygulamaya dönüştür
            page.locator(".fs-plus-btn").click()
            page.locator(".fs-plus-item", has_text="Görselden üret").click()
            page.wait_for_selector("dialog.fs-modal.is-hub-dialog[open]", timeout=10000)
            page.locator("dialog.is-hub-dialog input[type='file']").set_input_files(str(tiny_png_path))
            page.wait_for_selector("text=referans-katalog.png", timeout=8000)
            page.locator("#fs-img-note").fill("Fren kataloğu kartları ve sepet ekle")
            page.locator("dialog.is-hub-dialog .fs-hub-pane button[type='submit']").click()
            page.wait_for_timeout(900)
            frame.locator("text=referans-katalog.png").first.wait_for(timeout=10000)

            # 6) URL Stil Klonla: SSRF yerel adres engellemesi kullanıcıya net hata gösterir
            page.locator(".fs-plus-btn").click()
            page.locator(".fs-plus-item", has_text="URL stilinden").click()
            page.wait_for_selector("dialog.fs-modal.is-hub-dialog[open]", timeout=10000)
            page.locator("#fs-url-ref").fill("http://127.0.0.1/gizli")
            page.locator("dialog.is-hub-dialog .fs-hub-pane button[type='submit']").click()
            page.wait_for_timeout(600)
            assert page.locator("dialog.fs-modal.is-hub-dialog[open]").count() == 1, "Engellenen yerel URL modalı kapatmamalı"

            assert not errors, f"Sayfa hataları: {errors}"
            ctx.close()
            browser.close()
            print("OK v9.5.0 Saha Satış Premium, Oto Parça AI, 8 Sektör, Keşfet & Görsel kabul provası geçti")
    finally:
        proc.terminate()
        try:
            proc.wait(timeout=5)
        except Exception:
            proc.kill()
        shutil.rmtree(tmp, ignore_errors=True)


if __name__ == "__main__":
    main()
