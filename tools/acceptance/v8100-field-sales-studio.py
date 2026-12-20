#!/usr/bin/env python3
"""Gitmapp v8.10.0 Saha Özel Tam-Ekran Stüdyosu ve Kontrol Merkezi Chromium kabul provası.
Not: Chromium tablet/masaüstü viewport simülasyonudur; fiziksel iPad Safari + gerçek mikrofon değildir.
"""
import json, os, re, secrets, shutil, socket, subprocess, tempfile, time, urllib.request, uuid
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
            browser = p.chromium.launch(headless=True, executable_path=os.getenv("CHROMIUM") or shutil.which("chromium"))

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

            page.get_by_role("button", name="İzin alındı", exact=True).click()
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

            # Açık Merkez + sahada çevrimdışı notlar ve 0 ₺ seçimi.
            deal_url = f"{api_url}/api/field/deals/{ada_opt}"
            before = api_json(deal_url, token=merve_tok)["deal"]
            assert before["demoRemainingKurus"] > 0
            # Temsilcide eski bütçe verisini canlandır: merkez/sunucuda hâlâ bütçe var.
            def stale_budget(route):
                response = route.fetch()
                doc = response.json()
                doc["deal"]["demoRemainingKurus"] = 0
                route.fulfill(response=response, json=doc)
            page.route(deal_url, stale_budget)
            page.reload(wait_until="domcontentloaded")
            page.locator("select.fs-deal-picker").select_option(ada_opt)
            compact = page.get_by_role("button", name="Kapsamı Küçült (0 ₺)", exact=True)
            compact.wait_for()
            page.get_by_role("button", name="Çevrimdışı", exact=True).click()
            pending_dot = []
            page.on("request", lambda req: pending_dot.append(req.post_data_json)
                    if req.method == "POST" and req.url == deal_url + "/dot" else None)
            compact.click()
            page.get_by_role("tab", name="Görüşme", exact=True).click()
            field = page.get_by_role("textbox", name="Elle görüşme notu", exact=True)
            save = page.get_by_role("button", name="Notu Kaydet", exact=True)
            page.evaluate("""() => {
              const orig = Storage.prototype.setItem;
              window.restoreQueueStorage = () => { Storage.prototype.setItem = orig; };
              Storage.prototype.setItem = function(key, value) {
                if (key.startsWith('gm_fs_offline_queue_v2_')) throw new DOMException('test', 'QuotaExceededError');
                return orig.call(this, key, value);
              };
            }""")
            field.fill("Depolama hatası provası")
            save.click()
            assert field.input_value() == "Depolama hatası provası", "Kaydedilmeyen not silindi"
            page.evaluate("window.restoreQueueStorage()")
            notes = [f"Çevrimdışı kabul notu {n:02d}" for n in range(1, 27)]
            for note in notes:
                field.fill(note)
                save.click()
                assert field.input_value() == "", "Başarılı kayıtta alan temizlenmeli"
            assert not pending_dot, "Çevrimdışıyken Dot isteği ağa gitmemeli"

            # Yeniden açıldığında kalıcı kuyruk, aynı müşteri için yeniden oynatılır.
            page.unroute(deal_url, stale_budget)
            page.reload(wait_until="domcontentloaded")
            deadline = time.monotonic() + 20
            while time.monotonic() < deadline:
                after = api_json(deal_url, token=merve_tok)["deal"]
                stored = [msg["text"] for msg in after["messages"] if msg["text"] in notes]
                if stored == notes:
                    break
                page.wait_for_timeout(160)
            assert stored == notes, f"Notlar sıralı ve tek kopya bekleniyordu: {stored}"
            assert len(pending_dot) == 1 and pending_dot[0]["fallbackMode"] == "compact"
            assert pending_dot[0]["templateId"] == before["templateId"]
            assert after["draftId"] == before["draftId"]
            assert after["demoVersion"] == before["demoVersion"] + 1
            assert after["demoSpentKurus"] == before["demoSpentKurus"]
            assert "scope_compact" in after["revisions"][0]["tools"]
            adm.get_by_text(re.compile(rf"Canlı Demo Birebir Önizleme \(v{after['demoVersion']} ·")).wait_for(timeout=12000)

            # Bir görüşmenin kalıcı ret yanıtı, başka görüşmeyi bekletmemeli.
            other = api_json(f"{api_url}/api/field/deals", "POST", {
                "customerName": "Diğer Pilot Görüşme", "sector": "restoran", "targetKind": "site",
                "brief": "Bağımsız kuyruk testi",
            }, merve_tok)["deal"]["id"]
            entries = [
                {"id": str(uuid.uuid4()), "kind": "note", "dealId": deal_id, "text": label}
                for deal_id, label in [(ada_opt, "Ada A1"), (ada_opt, "Ada A2"), (other, "Bağımsız B1")]
            ]
            page.wait_for_function("""() => Object.keys(localStorage).some(
                key => key.startsWith('gm_fs_offline_queue_v2_') && JSON.parse(localStorage.getItem(key)).length === 0)""")
            page.evaluate("""entries => {
                const key = Object.keys(localStorage).find(k => k.startsWith('gm_fs_offline_queue_v2_'));
                localStorage.setItem(key, JSON.stringify(entries));
            }""", entries)
            def reassigned(route):
                route.fulfill(status=404, json={"error": "Görüşme bulunamadı."})
            page.route(deal_url + "/notes", reassigned)
            page.reload(wait_until="domcontentloaded")
            page.get_by_text("2 çevrimdışı kayıt cihazda bekliyor.", exact=False).wait_for()
            page.get_by_text("İlgili görüşme kontrol edilmeli.", exact=False).wait_for()
            other_url = f"{api_url}/api/field/deals/{other}"
            assert [m["text"] for m in api_json(other_url, token=merve_tok)["deal"]["messages"]].count("Bağımsız B1") == 1
            assert not any(m["text"] in ("Ada A1", "Ada A2") for m in api_json(deal_url, token=merve_tok)["deal"]["messages"])
            page.unroute(deal_url + "/notes", reassigned)
            page.get_by_role("button", name="Bekleyenleri Yeniden Dene", exact=True).click()
            page.get_by_text("2 çevrimdışı kayıt cihazda bekliyor.", exact=False).wait_for(state="hidden")
            synced = api_json(deal_url, token=merve_tok)["deal"]["messages"]
            assert [m["text"] for m in synced if m["text"] in ("Ada A1", "Ada A2")] == ["Ada A1", "Ada A2"]
            assert [m["text"] for m in api_json(other_url, token=merve_tok)["deal"]["messages"]].count("Bağımsız B1") == 1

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
