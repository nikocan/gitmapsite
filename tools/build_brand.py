"""Generate corporate Gitmapp brand SVGs, favicons, OG image, and cross-device PWA install PNGs."""
from pathlib import Path
from shutil import which
import subprocess
import sys
import tempfile

root = Path(__file__).resolve().parents[1]
brand = root / "brand"
ns = "http://www.w3.org/2000/svg"

# Corporate geometric Gitmapp monogram:
# Precision architectural 'G' frame fused with an unobstructed upward connected node-branch ray.
# Centered optically on a 96x96 grid with >= 7px clearance around the branch for crisp rendering at 16px-1024px.
MONOGRAM_PATH = (
    '<path d="M46.5 29A22 22 0 1 0 68.5 51H50.5" '
    'fill="none" stroke="{stroke}" stroke-width="8.5" stroke-linecap="round" stroke-linejoin="round"/>'
    '<path d="M47 51L66 28" '
    'fill="none" stroke="{accent}" stroke-width="6.4" stroke-linecap="round" stroke-linejoin="round"/>'
    '<circle cx="68.5" cy="25" r="5.6" fill="{accent}"/>'
    '<circle cx="47" cy="51" r="4.6" fill="{stroke}"/>'
)


def monochrome_svg(stroke: str, accent: str) -> str:
    body = MONOGRAM_PATH.format(stroke=stroke, accent=accent)
    return (
        f'<svg xmlns="{ns}" viewBox="0 0 96 96">\n'
        f'  <title>Gitmapp</title>\n'
        f'  <g transform="translate(0 1)">{body}</g>\n'
        f'</svg>\n'
    )


def tile_svg(radius: int = 0, scale: float = 1.0) -> str:
    tx = round(48 * (1 - scale), 2)
    ty = round(48 * (1 - scale) + 1.0 * scale, 2)
    inner = MONOGRAM_PATH.format(stroke="url(#gm-ink)", accent="url(#gm-acc)")
    clip_def = (
        f'\n    <clipPath id="gm-tile-clip"><rect width="96" height="96" rx="{radius}"/></clipPath>'
        if radius
        else ""
    )
    clip_attr = ' clip-path="url(#gm-tile-clip)"' if radius else ""
    border = (
        f'\n    <rect x="1.5" y="1.5" width="93" height="93" rx="{max(0, radius - 1)}" '
        f'fill="none" stroke="rgba(255,255,255,0.16)" stroke-width="1.5"/>'
        if radius
        else ""
    )
    return (
        f'<svg xmlns="{ns}" viewBox="0 0 96 96">\n'
        f'  <title>Gitmapp</title>\n'
        f'  <defs>{clip_def}\n'
        f'    <linearGradient id="gm-bg" x1="12%" y1="4%" x2="88%" y2="96%">\n'
        f'      <stop offset="0%" stop-color="#172033"/>\n'
        f'      <stop offset="52%" stop-color="#0d1321"/>\n'
        f'      <stop offset="100%" stop-color="#07090f"/>\n'
        f'    </linearGradient>\n'
        f'    <radialGradient id="gm-glow-a" cx="76%" cy="18%" r="58%">\n'
        f'      <stop offset="0%" stop-color="#38bdf8" stop-opacity="0.34"/>\n'
        f'      <stop offset="60%" stop-color="#6366f1" stop-opacity="0.12"/>\n'
        f'      <stop offset="100%" stop-color="#0d1321" stop-opacity="0"/>\n'
        f'    </radialGradient>\n'
        f'    <radialGradient id="gm-glow-b" cx="18%" cy="88%" r="52%">\n'
        f'      <stop offset="0%" stop-color="#2563eb" stop-opacity="0.24"/>\n'
        f'      <stop offset="100%" stop-color="#07090f" stop-opacity="0"/>\n'
        f'    </radialGradient>\n'
        f'    <linearGradient id="gm-ink" x1="20%" y1="15%" x2="80%" y2="88%">\n'
        f'      <stop offset="0%" stop-color="#ffffff"/>\n'
        f'      <stop offset="100%" stop-color="#dbeafe"/>\n'
        f'    </linearGradient>\n'
        f'    <linearGradient id="gm-acc" x1="0%" y1="100%" x2="100%" y2="0%">\n'
        f'      <stop offset="0%" stop-color="#38bdf8"/>\n'
        f'      <stop offset="100%" stop-color="#818cf8"/>\n'
        f'    </linearGradient>\n'
        f'  </defs>\n'
        f'  <g{clip_attr}>\n'
        f'    <rect width="96" height="96" fill="url(#gm-bg)"/>\n'
        f'    <rect width="96" height="96" fill="url(#gm-glow-a)"/>\n'
        f'    <rect width="96" height="96" fill="url(#gm-glow-b)"/>{border}\n'
        f'  </g>\n'
        f'  <g transform="translate({tx} {ty}) scale({scale})">{inner}</g>\n'
        f'</svg>\n'
    )


# Update corporate brand vector files
(brand / "lockup-light.svg").write_text(monochrome_svg("#0f172a", "#2563eb"), encoding="utf-8")
(brand / "lockup-dark.svg").write_text(monochrome_svg("#f8fafc", "#38bdf8"), encoding="utf-8")
(brand / "mark.svg").write_text(tile_svg(radius=48, scale=0.86), encoding="utf-8")
(brand / "app-icon.svg").write_text(tile_svg(radius=22, scale=0.90), encoding="utf-8")

if "--svg-only" in sys.argv:
    raise SystemExit

CHROME = which("google-chrome") or which("chromium") or "google-chrome"


def render_html(html_text: str, width: int, height: int, out: str) -> None:
    with tempfile.TemporaryDirectory() as directory:
        page = Path(directory) / "render.html"
        page.write_text(html_text, encoding="utf-8")
        subprocess.run(
            [
                CHROME,
                "--headless=new",
                "--no-sandbox",
                "--hide-scrollbars",
                "--default-background-color=00000000",
                f"--window-size={width},{height}",
                f"--screenshot={out}",
                page.as_uri(),
            ],
            check=True,
            capture_output=True,
        )


def raster(svg_text: str, size: int, out: str) -> None:
    html_text = (
        f'<html><body style="margin:0;background:transparent">'
        f'<div style="width:{size}px;height:{size}px">'
        + svg_text.replace("<svg ", f'<svg width="{size}" height="{size}" ', 1)
        + "</div></body></html>"
    )
    render_html(html_text, size, size, out)


# App icons & favicon across web, Android APK/TWA, iOS WebClip, and store submission
full = tile_svg(radius=0, scale=0.88)
for size in (144, 180, 192, 512, 1024):
    raster(full, size, str(root / f"pwa/icon-{size}.png"))

favicon_svg = tile_svg(radius=22, scale=0.90)
raster(favicon_svg, 32, str(root / "pwa/favicon-32.png"))

# Maskable icons keep the monogram inside the 80% safe circle across Android/iOS launchers
safe = tile_svg(radius=0, scale=0.68)
for size in (192, 512):
    raster(safe, size, str(root / f"pwa/icon-maskable-{size}.png"))

# Corporate OpenGraph / Twitter image (1200x630)
icon_inline = tile_svg(radius=22, scale=0.90).replace("<svg ", '<svg width="88" height="88" ', 1)
og_html = f"""<!doctype html>
<html>
<head><meta charset="utf-8"><style>
*{{box-sizing:border-box}}
body{{margin:0;width:1200px;height:630px;overflow:hidden;font-family:Inter,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;background:#0d1321;color:#f8fafc;display:flex;align-items:center;justify-content:center;position:relative}}
.bg{{position:absolute;inset:0;background:radial-gradient(720px 420px at 82% 16%,rgba(56,189,248,.24),transparent 65%),radial-gradient(620px 420px at 14% 88%,rgba(37,99,235,.22),transparent 62%),linear-gradient(155deg,#172033 0%,#0d1321 55%,#07090f 100%)}}
.card{{position:relative;z-index:1;width:1040px;display:flex;align-items:center;justify-content:space-between;gap:56px}}
.left{{flex:1;display:flex;flex-direction:column;gap:22px}}
.brand-row{{display:flex;align-items:center;gap:20px}}
.brand-name{{font-size:34px;font-weight:800;letter-spacing:-0.03em}}
.badge{{display:inline-flex;align-items:center;padding:8px 16px;border-radius:999px;background:rgba(56,189,248,.14);border:1px solid rgba(56,189,248,.35);color:#bae6fd;font-size:15px;font-weight:700;letter-spacing:0.04em;width:fit-content}}
h1{{margin:0;font-size:52px;line-height:1.12;letter-spacing:-0.04em;font-weight:800;color:#ffffff}}
p{{margin:0;font-size:23px;line-height:1.45;color:#cbd5e1;max-width:600px}}
.pills{{display:flex;gap:12px;flex-wrap:wrap;margin-top:4px}}
.pills span{{padding:10px 18px;border-radius:12px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.12);font-size:17px;font-weight:600;color:#e2e8f0}}
.right{{width:340px;padding:24px;border-radius:24px;background:rgba(15,23,42,.82);border:1px solid rgba(148,163,184,.2);display:flex;flex-direction:column;gap:14px;box-shadow:0 28px 60px rgba(0,0,0,.45)}}
.r-row{{padding:14px 16px;border-radius:14px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08);display:flex;flex-direction:column;gap:4px}}
.r-row small{{font-size:13px;color:#38bdf8;font-weight:700;letter-spacing:0.03em;text-transform:uppercase}}
.r-row strong{{font-size:17px;color:#f8fafc;font-weight:600}}
</style></head>
<body>
<div class="bg"></div>
<div class="card">
  <div class="left">
    <div class="brand-row">{icon_inline}<span class="brand-name">gitmapp.com</span></div>
    <span class="badge">AI APPLICATION &amp; AGENT STUDIO · ANDROID · IOS · WEB</span>
    <h1>Fikrini ürüne dönüştür.<br/>Build Apps &amp; AI Agents.</h1>
    <p>Uygulama, web sitesi, oyun ve kişisel yapay zekâ asistanlarını dakikalar içinde geliştir, incele ve tüm cihazlara indir.</p>
    <div class="pills"><span>Android APK</span><span>iOS &amp; iPad</span><span>Desktop PWA</span><span>EU AI Act &amp; KVKK Ready</span></div>
  </div>
  <div class="right">
    <div class="r-row"><small>Studio</small><strong>Web, Mobile &amp; Games in Minutes</strong></div>
    <div class="r-row"><small>Oti Voice &amp; Dot</small><strong>Self-Evolving AI Assistants</strong></div>
    <div class="r-row"><small>Governance</small><strong>Git Diff Preview &amp; Human Gate</strong></div>
    <div class="r-row"><small>Distribution</small><strong>Direct APK, iOS &amp; Store Ready</strong></div>
  </div>
</div>
</body></html>"""
render_html(og_html, 1200, 630, str(brand / "og-image.png"))

# Richer PWA Install UI screenshots (desktop wide 1280x720 + mobile narrow 750x1334)
screen_css = """
*{box-sizing:border-box}
body{margin:0;overflow:hidden;font-family:Inter,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;background:#121416;color:#f1f3f5;display:flex;flex-direction:column}
.bar{height:64px;padding:0 28px;border-bottom:1px solid #2b3037;background:#17191c;display:flex;align-items:center;justify-content:space-between}
.br{display:flex;align-items:center;gap:12px;font-weight:700;font-size:20px}
.chip{padding:8px 16px;border-radius:999px;background:#292c31;border:1px solid #343a43;font-size:14px;color:#9cb8dc;font-weight:600}
.main{flex:1;padding:42px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:28px;background:radial-gradient(640px 320px at 50% 10%,rgba(62,131,255,.16),transparent 70%)}
h1{margin:0;font-size:44px;text-align:center;letter-spacing:-0.04em}
.prompt{width:min(760px,100%);padding:20px 24px;border-radius:22px;background:#212327;border:1px solid #405778;display:flex;flex-direction:column;gap:16px}
.p-txt{font-size:18px;color:#cbd5e1}
.p-bar{display:flex;justify-content:space-between;align-items:center}
.btn{padding:10px 20px;border-radius:12px;background:#e7eaef;color:#17191c;font-weight:700;font-size:15px}
.cards{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px;width:min(900px,100%)}
.c{padding:20px;border-radius:16px;background:#212327;border:1px solid #343a43;display:flex;flex-direction:column;gap:8px}
.c small{color:#9cb8dc;font-weight:700}
.c strong{font-size:18px}
.c span{color:#b4bdc8;font-size:14px;line-height:1.45}
"""
icon_sm = tile_svg(radius=22, scale=0.90).replace("<svg ", '<svg width="34" height="34" ', 1)

desktop_shot = f"""<!doctype html><html><head><meta charset="utf-8"><style>{screen_css}</style></head>
<body>
<div class="bar"><div class="br">{icon_sm}<span>Gitmapp Stüdyo</span></div><span class="chip">Oti · Kişisel &amp; Kurumsal Yapay Zekâ</span></div>
<div class="main">
  <h1>Ne geliştirelim?</h1>
  <div class="prompt">
    <div class="p-txt">Randevu takvimli, QR ödemeli modern bir klinik yönetim uygulaması hazırla…</div>
    <div class="p-bar"><span class="chip">Gopilot · Akıllı Model</span><span class="btn">Üretime başla →</span></div>
  </div>
  <div class="cards">
    <div class="c"><small>STÜDYO</small><strong>Canlı Önizleme ve Kod</strong><span>Değişiklikleri yayınlamadan önce incele, dal aç ve GitHub’a gönder.</span></div>
    <div class="c"><small>OTİ &amp; DOT</small><strong>Sesli &amp; Akıllı Asistanlar</strong><span>Özel ajanlar üret, telefonuna veya bilgisayarına indir.</span></div>
    <div class="c"><small>GÜVEN</small><strong>İnsan Onayı &amp; Yasal Uyum</strong><span>Her kritik adımda şeffaf onay kapısı, KVKK ve GDPR denetimi.</span></div>
  </div>
</div></body></html>"""
render_html(desktop_shot, 1280, 720, str(root / "pwa/screenshot-desktop.png"))

mobile_shot = f"""<!doctype html><html><head><meta charset="utf-8"><style>{screen_css}
h1{{font-size:42px}}
.main{{padding:36px 28px;gap:30px;justify-content:flex-start;padding-top:88px}}
.cards{{grid-template-columns:1fr;gap:16px}}
.c{{padding:22px}}
.c strong{{font-size:22px}}
.c span{{font-size:17px}}
</style></head>
<body>
<div class="bar"><div class="br">{icon_sm}<span>Gitmapp</span></div><span class="chip">Mobil Uygulama</span></div>
<div class="main">
  <h1>Fikrini söyle.<br/>Hemen kurulsun.</h1>
  <div class="prompt">
    <div class="p-txt">Müşteri takip ve günlük brifing asistanı oluştur…</div>
    <div class="p-bar"><span class="chip">Sesli · Zero-UI</span><span class="btn">Başla</span></div>
  </div>
  <div class="cards">
    <div class="c"><small>ANDROID &amp; IOS</small><strong>Cepte Tam Ekran Deneyim</strong><span>Bildirimler, çevrimdışı koruma ve anında yayın.</span></div>
    <div class="c"><small>GİZLİLİK &amp; KONTROL</small><strong>Verilerin Kontrolün Altında</strong><span>Tek tıkla veri dışa aktarma, hesap silme ve onay kalkanı.</span></div>
  </div>
</div></body></html>"""
render_html(mobile_shot, 750, 1334, str(root / "pwa/screenshot-mobile.png"))
