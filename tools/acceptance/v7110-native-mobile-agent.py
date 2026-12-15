"""End-to-end Playwright acceptance test for v7.11.0:
- Desktop (#dot-fabrika): Beginner 1-step autopilot -> signed Android APK (verified via apksigner & aapt2),
  iOS .mobileconfig WebClip profile, standalone Oti URL, ZERO .html download buttons
- Mobile 390x844 Dark & Light Standalone App: ZERO Gitmapp studio chrome, Oti conversation UI,
  Gmail-style inbox rows with swipe-left archive, swipe-right summary, tap Bottom Sheet, Live Voice wave bar
- Narrow Mobile 320x568: zero horizontal overflow & zero console/page errors
"""

from pathlib import Path
from playwright.sync_api import expect
from browser_support import BASE_URL, ROOT, sync_playwright
import json
import os
import re
import shutil
import secrets
import socket
import subprocess
import tempfile
import time
import urllib.request

SCREENS_DIR = ROOT / "validation" / "screens" / "v7110"
SCREENS_DIR.mkdir(parents=True, exist_ok=True)
BUILD_TOOLS = Path(os.getenv("ANDROID_BUILD_TOOLS","/opt/android-sdk/build-tools/35.0.0"))
APP_SECRET = secrets.token_hex(32)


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


def seed_gmail_rows(db_path: Path, user_id: str, secret: str):
    node_script = r"""
import { DatabaseSync } from "node:sqlite";
import crypto from "node:crypto";
const [dbPath, userId, secret] = process.argv.slice(1);
const key = crypto.createHash("sha256").update(secret + ":byok").digest();
const enc = (plain) => {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv("aes-256-gcm", key, iv);
  const e = Buffer.concat([c.update(String(plain), "utf8"), c.final()]);
  return [iv, c.getAuthTag(), e].map((b) => b.toString("base64")).join(".");
};
const db = new DatabaseSync(dbPath);
const now = Date.now();
db.prepare("INSERT OR REPLACE INTO dot_mail_accounts VALUES(?,?,?,?,?,?,?,?,?,?)").run(
  "MA_QA1", userId, "gmail", "qa-v7110@gmail.com", "Gmail", enc("{}"), "connected", now, "", now
);
const msgs = [
  ["MSG_QA1", "Ahmet Demir <ahmet@firma.com>", "Q4 Sözleşme Onayı Acil", "Bugün 17:00 öncesi Q4 sözleşme onayı bekleniyor.", "Merhaba, ekteki Q4 sözleşme taslağını bugün 17:00'ye kadar onaylayabilir misiniz?", now - 120000, 1, "acil", 3, "Q4 sözleşmesi için 17:00 öncesi yönetici onayı isteniyor.", "yanitla"],
  ["MSG_QA2", "Selin Yılmaz <selin@musteri.com>", "Teklif Revizyonu ve Toplantı", "Yarın 10:30 toplantısı öncesi fiyat revizyonu talebi.", "Selamlar, revize kurumsal teklifi yarın sabahki toplantıdan önce paylaşabilir misiniz?", now - 3600000, 1, "onemli", 2, "Yarın 10:30 toplantısı için fiyat teklifi revizyonu bekliyor.", "yanitla"],
  ["MSG_QA3", "Finans Ekibi <finans@sirket.com>", "Haftalık Tahsilat Özeti", "Bu hafta toplam 482.500 TL tahsilat tamamlandı.", "Haftalık tahsilat raporu ve banka mutabakatı sorunsuz kapatıldı.", now - 7200000, 0, "ozet", 1, "Haftalık tahsilat 482.500 TL ile hedeflerin %8 üzerinde kapandı.", "not_al"]
];
const ins = db.prepare("INSERT OR REPLACE INTO dot_mail_messages VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,0,0)");
for (const m of msgs) {
  ins.run(m[0], userId, "MA_QA1", "rem-" + m[0], "thr-" + m[0], enc(m[1]), enc("qa-v7110@gmail.com"), enc(m[2]), enc(m[3]), enc(m[4]), m[5], m[6], m[7], m[8], enc(m[9]), m[10]);
}
"""
    subprocess.run(
        ["node", "--input-type=module", "-e", node_script, str(db_path), user_id, secret],
        cwd=str(ROOT),
        check=True,
    )


def open_configured_page(browser, width, height, api_url=None, token=None):
    is_mobile = width <= 420
    context = browser.new_context(
        viewport={"width": width, "height": height},
        is_mobile=is_mobile,
        has_touch=is_mobile,
        reduced_motion="reduce",
        accept_downloads=True,
    )
    if token:
        context.add_init_script(f"window.localStorage.setItem('gms_tok', {json.dumps(json.dumps(token))});")
    page = context.new_page()
    if os.getenv("BROWSER_LIB"):
        # Üçüncü taraf görsel ve yazı tipi istekleri yerel kabul testine dahil değil.
        page.route("https://**/*",lambda route: route.fulfill(status=204) if route.request.resource_type in ("image","font","stylesheet") else route.abort())
        page.route("https://unpkg.com/**",lambda route: route.fulfill(path=Path(os.environ["BROWSER_LIB"])/route.request.url.split("/")[-1]))
        page.route("https://fonts.**",lambda route: route.fulfill(status=200,content_type="text/css",body=""))
    errors = []
    page.on("pageerror", lambda exc: errors.append(f"pageerror: {exc}"))

    def on_console(msg):
        if msg.type == "error":
            text = msg.text or ""
            if "favicon" in text.lower():
                return
            errors.append(f"console.error: {text}")

    page.on("console", on_console)
    if api_url:
        page.route(
            "**/config.js*",
            lambda route: route.fulfill(
                status=200,
                content_type="application/javascript",
                body=f"window.GMS_CONFIG = {{ api: {json.dumps(api_url)} }};",
            ),
        )
    return context, page, errors


def swipe_horizontal(page, locator, dx: float):
    locator.scroll_into_view_if_needed()
    box = locator.bounding_box()
    assert box, "Swipe target has no bounding box"
    cx = box["x"] + box["width"] * 0.45
    cy = box["y"] + box["height"] * 0.5
    page.mouse.move(cx, cy)
    page.mouse.down()
    page.mouse.move(cx + dx, cy, steps=10)
    page.mouse.up()


def main():
    api_port = pick_free_port()
    api_url = f"http://127.0.0.1:{api_port}"
    tmp_dir = tempfile.mkdtemp(prefix="v7110-qa-")
    db_path = Path(tmp_dir) / "v7110.db"
    admin_email = "admin-v7110@gitmapp.test"

    env = os.environ.copy()
    env.update({
        "PORT": str(api_port),
        "DB_PATH": str(db_path),
        "ADMIN_EMAIL": admin_email,
        "SECRET": APP_SECRET,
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
                "email": f"v7110qa-{int(time.time() * 1000)}@gitmapp.test",
                "password": "TestPassword123!",
                "name": "QA Yönetici Kullanıcı",
            },
        )
        user_tok = reg["token"]
        user_id = reg["user"]["id"]
        seed_gmail_rows(db_path, user_id, APP_SECRET)
        print(f"[v7110 QA] API={api_url} USER={user_id}")

        with sync_playwright() as p:
            exe = os.getenv("CHROMIUM") or shutil.which("chromium") or shutil.which("google-chrome")
            launch_kw = {"headless": True}
            if exe:
                launch_kw["executable_path"] = exe
            browser = p.chromium.launch(**launch_kw)
            try:
                # 1) Desktop 1440x900: Tek seferde ajan -> imzalı Android APK + iOS mobileconfig + canlı Oti/Gmail önizleme
                ctx, page, errors = open_configured_page(browser, 1440, 900, api_url, user_tok)
                page.goto(f"{BASE_URL}/#dot-fabrika", wait_until="domcontentloaded")
                expect(page.locator(".aps-autopilot-bar")).to_be_visible(timeout=12000)

                goal_input = page.get_by_label("Kişisel ajanın ne iş yapsın?")
                goal_input.fill("Yönetici asistanı ve acil Gmail posta yöneticisi kur")
                page.get_by_role("button", name="Tek Seferde Kur").click()

                expect(page.locator(".aps-studio-grid")).to_be_visible(timeout=12000)
                screen = page.locator(".aps-phone-bezel .gm-mob-screen")
                expect(screen).to_be_visible(timeout=10000)
                page.get_by_label("Karşılama mesajı", exact=True).fill("Bugün neye odaklanalım?")
                page.locator(".aps-personal input").first.fill("Atlas")
                expect(screen.locator(".oti-welcome h2")).to_have_text("Bugün neye odaklanalım?")
                page.get_by_role("button",name="Değişiklikleri kaydet").click()
                expect(page.get_by_role("button",name="Değişiklikleri kaydet")).to_be_disabled()
                expect(screen.locator(".gm-mob-title-row b")).to_have_text("Atlas")
                screen.get_by_role("tab",name=re.compile("Posta")).click()
                expect(screen.get_by_role("region", name="Posta").get_by_text("Q4 Sözleşme Onayı Acil")).to_be_visible(timeout=10000)
                screen.get_by_role("tab",name="Asistan").click()
                page.set_viewport_size({"width":390,"height":844})
                page.get_by_role("button",name="Telefon önizlemesi",exact=True).click()
                expect(screen).to_be_visible()
                assert_no_horizontal_overflow(page,"mobile studio")
                screen.screenshot(path=str(SCREENS_DIR / "oti-preview.png"))
                page.set_viewport_size({"width":1440,"height":900})
                assert page.locator("button, a").filter(has_text=re.compile(r"\.html", re.I)).count() == 0, "Unexpected .html download control"
                assert_no_horizontal_overflow(page, "desktop 1440 packager studio")
                page.locator(".aps-studio-grid").scroll_into_view_if_needed()
                page.screenshot(path=str(SCREENS_DIR / "01-desktop-packager-studio.png"), full_page=False)

                # İmzalı Android APK indir + apksigner & aapt2 ile doğrula
                with page.expect_download(timeout=15000) as apk_dl:
                    page.get_by_role("link", name="Android Uygulamasını İndir (.apk)").click()
                apk_path = Path(tmp_dir) / (apk_dl.value.suggested_filename or "ajan.apk")
                apk_dl.value.save_as(str(apk_path))
                assert apk_path.read_bytes()[:4] == b"PK\x03\x04", "APK header is not ZIP"

                verify_res = subprocess.run(
                    [str(BUILD_TOOLS / "apksigner"), "verify", "--verbose", "--min-sdk-version", "24", str(apk_path)],
                    capture_output=True,
                    text=True,
                    check=True,
                )
                assert "Verified using v2 scheme (APK Signature Scheme v2): true" in verify_res.stdout, verify_res.stdout

                badging = subprocess.run(
                    [str(BUILD_TOOLS / "aapt2"), "dump", "badging", str(apk_path)],
                    capture_output=True,
                    text=True,
                    check=True,
                ).stdout
                assert "package: name='com.gitmapp.agent." in badging, badging
                assert "android.permission.RECORD_AUDIO" in badging, badging

                # iPhone / iPad .mobileconfig indir + plist doğrula
                with page.expect_download(timeout=10000) as ios_dl:
                    page.get_by_role("link", name="iPhone / iPad Profili (.mobileconfig)").click()
                ios_path = Path(ios_dl.value.path())
                ios_xml = ios_path.read_text(encoding="utf-8")
                assert "<string>com.apple.webClip.managed</string>" in ios_xml
                assert "<key>FullScreen</key>" in ios_xml and "<true/>" in ios_xml
                assert "<key>Icon</key>" in ios_xml and "<data>" in ios_xml

                standalone_app_url = page.get_by_role("link", name="Tam Ekran Uygulamayı Aç").get_attribute("href")
                assert standalone_app_url and "/api/dot-factory/agents/" in standalone_app_url and "/app?t=" in standalone_app_url
                assert not errors, f"Desktop errors: {errors}"
                ctx.close()

                # 2) Mobile 390x844 Dark: Bağımsız Telefon Uygulaması (Zero Gitmapp UI, saf Oti + Gmail)
                ctx_m, page_m, errors_m = open_configured_page(browser, 390, 844)
                # Local microphone and playback doubles for repeatable permission, hang-up and echo checks.
                page_m.add_init_script("""
                    window.qaMics=[];
                    window.SpeechRecognition=class {
                      start(){window.qaMics.push(this);}
                      abort(){this.onend?.();}
                    };
                    window.Audio=class {
                      play(){window.qaOutput=this; return Promise.resolve();}
                      pause(){this.paused=true;}
                      removeAttribute(){}
                    };
                """)
                page_m.goto(standalone_app_url, wait_until="domcontentloaded")
                expect(page_m.locator(".hero")).to_be_visible(timeout=12000)
                expect(page_m.locator("#heroGreeting")).to_have_text("Bugün neye odaklanalım?")
                expect(page_m.locator("#agName")).to_have_text("Atlas")
                expect(page_m.locator("#promptChips")).to_be_visible()
                prompt=page_m.locator("#promptInput")
                before=prompt.bounding_box()["height"]
                prompt.fill("Uzun bir satır " * 25)
                assert prompt.bounding_box()["height"]>before
                page_m.locator(".seg button[data-view='2']").click()
                assert prompt.input_value()=="Uzun bir satır " * 25
                page_m.locator(".seg button[data-view='0']").click()
                prompt.fill("")
                expect(page_m.locator("#composerForm")).to_be_visible()
                expect(page_m.locator("#liveVoiceBtn")).to_be_visible()

                body_text = page_m.locator("body").inner_text()
                for forbidden in ["Dot Fabrikası", "Tek Seferde Kur", "Arayüz Stüdyosu", ".html"]:
                    assert forbidden not in body_text, f"Forbidden studio string leaked into standalone app: {forbidden}"

                assert_no_horizontal_overflow(page_m, "mobile 390 dark standalone home")
                page_m.screenshot(path=str(SCREENS_DIR / "02-mobile-390-oti-home-dark.png"), full_page=False)

                # Posta görünümü (Gmail düzeni + 3 posta satırı)
                page_m.locator(".seg button[data-view='1']").click()
                mail_rows = page_m.locator("#mailList .gm-swipe")
                expect(mail_rows).to_have_count(3, timeout=10000)
                page_m.wait_for_timeout(350)
                page_m.screenshot(path=str(SCREENS_DIR / "03-mobile-390-gmail-inbox-dark.png"), full_page=False)

                # Gmail satırına dokun -> Bottom Sheet açılır
                mail_rows.nth(0).locator(".gm-main").click()
                sheet = page_m.locator("#sheetBg")
                expect(sheet).to_have_class(re.compile(r"\bon\b"), timeout=8000)
                expect(sheet.get_by_role("button", name="Yanıt Taslağı")).to_be_visible()
                expect(sheet.get_by_role("button", name="Arşivle")).to_be_visible()
                page_m.screenshot(path=str(SCREENS_DIR / "04-mobile-390-gmail-sheet-dark.png"), full_page=False)
                page_m.locator("#sheetBg").click(position={"x": 10, "y": 10})
                expect(sheet).not_to_have_class(re.compile(r"\bon\b"), timeout=5000)

                # Sağa parmak kaydır -> Özet Bottom Sheet açılır
                swipe_horizontal(page_m, mail_rows.nth(0).locator(".gm-row"), +105)
                expect(sheet).to_have_class(re.compile(r"\bon\b"), timeout=10000)
                sheet.get_by_role("button", name="Kapat").click()
                expect(sheet).not_to_have_class(re.compile(r"\bon\b"), timeout=5000)

                # Sola parmak kaydır -> Arşivle (3 satırdan 2 satıra düşer)
                swipe_horizontal(page_m, mail_rows.nth(1).locator(".gm-row"), -105)
                expect(mail_rows).to_have_count(2, timeout=10000)

                # Asistan görünümüne dön + Canlı Sesli Konuşma Barı aç
                page_m.locator(".seg button[data-view='0']").click()
                page_m.wait_for_timeout(300)
                page_m.locator("#liveVoiceBtn").click()
                expect(page_m.locator("#liveBar")).to_have_class(re.compile(r"\bon\b"), timeout=8000)
                expect(page_m.locator("#liveVoiceBtn")).to_be_hidden()
                assert page_m.evaluate("""() => {
                  const toast=document.getElementById('toastEl');
                  toast.classList.add('on');
                  const separated=toast.getBoundingClientRect().bottom<=document.getElementById('liveBar').getBoundingClientRect().top;
                  toast.classList.remove('on');
                  return separated;
                }""")
                page_m.screenshot(path=str(SCREENS_DIR / "05-mobile-390-oti-live-bar.png"), full_page=False)
                page_m.locator("#liveStopBtn").click()
                expect(page_m.locator("#liveBar")).not_to_have_class(re.compile(r"\bon\b"), timeout=5000)

                # Yazılı komut gönder -> yeni yanıt kartı eklenir (çift kart yok)
                page_m.locator("#promptInput").fill("Bugünkü öncelikli işleri özetle")
                expect(page_m.locator("#sendBtn")).to_be_visible()
                page_m.locator("#sendBtn").click()
                expect(page_m.locator("#messages .assistant").last).to_be_visible()
                expect(page_m.locator("#messages .user")).to_have_count(1)
                expect(page_m.locator("#messages .assistant")).to_have_count(1)
                expect(page_m.locator("#messages .assistant").last).not_to_have_text("Yanıt hazırlanıyor…")
                expect(page_m.locator("#feedCards .card").first).to_be_attached()
                assert page_m.locator("#messages .user").inner_text()=="Bugünkü öncelikli işleri özetle"

                # Aydınlık Oti temasına geç
                page_m.locator("#themeBtn").click()
                expect(page_m.locator("html")).to_have_attribute("data-theme", "light")
                assert_no_horizontal_overflow(page_m, "mobile 390 light standalone")
                page_m.screenshot(path=str(SCREENS_DIR / "06-mobile-390-oti-light.png"), full_page=False)
                def voice_reply(route):
                    req = route.request.post_data_json
                    assert req["channel"] == "voice" and req["audio"] is True
                    route.fulfill(status=200,json={"reply":"Sesli yanıt", "audio":"YWJj"})
                page_m.route("**/speak*",voice_reply)
                page_m.locator("#liveVoiceBtn").click()
                page_m.evaluate("""() => {
                  const result=[{transcript:"İşleri özetle"}];
                  result.isFinal=true;
                  qaMics.at(-1).onresult({results:[result],resultIndex:0});
                }""")
                page_m.wait_for_function("window.qaOutput?.src==='data:audio/mpeg;base64,YWJj'")
                assert page_m.evaluate("qaMics.length") == 2
                page_m.evaluate("qaOutput.onended()")
                assert page_m.evaluate("qaMics.length") == 3
                page_m.locator("#liveStopBtn").click()
                assert page_m.evaluate("qaOutput.paused && !qaOutput.onended")
                page_m.evaluate("window.SpeechRecognition=window.webkitSpeechRecognition=undefined")
                page_m.locator("#liveVoiceBtn").click()
                expect(page_m.locator("#liveVoiceBtn")).to_have_attribute("aria-pressed","false")
                expect(page_m.locator("#liveBar")).not_to_have_class(re.compile(r"\bon\b"))
                assert not errors_m, f"Mobile 390 standalone errors: {errors_m}"
                ctx_m.close()

                # 3) Narrow Mobile 320x568 Standalone App
                ctx_xs, page_xs, errors_xs = open_configured_page(browser, 320, 568)
                page_xs.goto(standalone_app_url, wait_until="domcontentloaded")
                expect(page_xs.locator("#messages .user")).to_be_visible(timeout=12000)
                assert_no_horizontal_overflow(page_xs, "mobile 320x568 standalone")
                page_xs.screenshot(path=str(SCREENS_DIR / "07-mobile-320-standalone.png"), full_page=False)
                assert not errors_xs, f"Mobile 320 standalone errors: {errors_xs}"
                ctx_xs.close()

                print("[v7110 QA] ALL PLAYWRIGHT, APKSIGNER, AAPT2 & MOBILECONFIG CHECKS PASSED")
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
