"""Generate corporate Gitmapp brand SVGs, favicons and cross-device PWA install PNGs."""
from pathlib import Path
from shutil import which
import subprocess
import sys
import tempfile

root = Path(__file__).resolve().parents[1]
brand = root / "brand"
ns = "http://www.w3.org/2000/svg"

# Corporate geometric Gitmapp monogram:
# Precision architectural 'G' frame fused with an upward connected node-branch arc.
# Designed on a 96x96 optical grid for sharp legibility from 16px favicon to 512px PWA icon.
MONOGRAM_PATH = (
    '<path d="M58.5 31.2A21.5 21.5 0 1 0 69 49.5H50.5" '
    'fill="none" stroke="{stroke}" stroke-width="8.5" stroke-linecap="round" stroke-linejoin="round"/>'
    '<path d="M48 49.5V35.5L60.5 23" '
    'fill="none" stroke="{accent}" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round"/>'
    '<circle cx="62.5" cy="21" r="5.5" fill="{accent}"/>'
    '<circle cx="48" cy="49.5" r="4.6" fill="{stroke}"/>'
)


def monochrome_svg(stroke: str, accent: str) -> str:
    body = MONOGRAM_PATH.format(stroke=stroke, accent=accent)
    return (
        f'<svg xmlns="{ns}" viewBox="0 0 96 96">\n'
        f'  <title>Gitmapp</title>\n'
        f'  <g transform="translate(0 3)">{body}</g>\n'
        f'</svg>\n'
    )


def tile_svg(radius: int = 0, scale: float = 1.0) -> str:
    clip = f' clip-path="inset(0 round {radius})"' if radius else ""
    tx = round(48 * (1 - scale), 2)
    ty = round(48 * (1 - scale) + 2.5 * scale, 2)
    inner = MONOGRAM_PATH.format(stroke="url(#gm-ink)", accent="url(#gm-acc)")
    border = (
        f'<rect x="1.5" y="1.5" width="93" height="93" rx="{max(0, radius - 1)}" '
        f'fill="none" stroke="rgba(255,255,255,0.14)" stroke-width="1.5"/>'
        if radius
        else ""
    )
    return (
        f'<svg xmlns="{ns}" viewBox="0 0 96 96">\n'
        f'  <title>Gitmapp</title>\n'
        f'  <defs>\n'
        f'    <linearGradient id="gm-bg" x1="12%" y1="4%" x2="88%" y2="96%">\n'
        f'      <stop offset="0%" stop-color="#172033"/>\n'
        f'      <stop offset="52%" stop-color="#0d1321"/>\n'
        f'      <stop offset="100%" stop-color="#07090f"/>\n'
        f'    </linearGradient>\n'
        f'    <radialGradient id="gm-glow-a" cx="74%" cy="18%" r="58%">\n'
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
        f'  <g{clip}>\n'
        f'    <rect width="96" height="96" fill="url(#gm-bg)"/>\n'
        f'    <rect width="96" height="96" fill="url(#gm-glow-a)"/>\n'
        f'    <rect width="96" height="96" fill="url(#gm-glow-b)"/>\n'
        f'    {border}\n'
        f'  </g>\n'
        f'  <g transform="translate({tx} {ty}) scale({scale})">{inner}</g>\n'
        f'</svg>\n'
    )


# Update corporate brand vector files
(brand / "lockup-light.svg").write_text(monochrome_svg("#0f172a", "#2563eb"), encoding="utf-8")
(brand / "lockup-dark.svg").write_text(monochrome_svg("#f8fafc", "#38bdf8"), encoding="utf-8")
(brand / "mark.svg").write_text(tile_svg(radius=48, scale=0.88), encoding="utf-8")
(brand / "app-icon.svg").write_text(tile_svg(radius=22, scale=0.92), encoding="utf-8")

if "--svg-only" in sys.argv:
    raise SystemExit

CHROME = which("google-chrome") or which("chromium") or "google-chrome"


def raster(svg_text: str, size: int, out: str) -> None:
    with tempfile.TemporaryDirectory() as directory:
        page = Path(directory) / "i.html"
        page.write_text(
            f'<html><body style="margin:0;background:transparent">'
            f'<div style="width:{size}px;height:{size}px">'
            + svg_text.replace("<svg ", f'<svg width="{size}" height="{size}" ', 1)
            + "</div></body></html>",
            encoding="utf-8",
        )
        subprocess.run(
            [
                CHROME,
                "--headless=new",
                "--no-sandbox",
                "--hide-scrollbars",
                "--default-background-color=00000000",
                f"--window-size={size},{size}",
                f"--screenshot={out}",
                page.as_uri(),
            ],
            check=True,
            capture_output=True,
        )


full = tile_svg(radius=0, scale=0.9)
for size in (180, 192, 512):
    raster(full, size, str(root / f"pwa/icon-{size}.png"))

# Maskable icons keep the monogram inside the 80% safe circle across Android/iOS launchers
safe = tile_svg(radius=0, scale=0.72)
for size in (192, 512):
    raster(safe, size, str(root / f"pwa/icon-maskable-{size}.png"))
