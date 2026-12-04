"""Generate the favicon, monochrome signature files and install icons from the master."""
from pathlib import Path
import subprocess
import tempfile
from xml.etree import ElementTree

root = Path(__file__).resolve().parents[1]
brand = root / "brand"
ns = "http://www.w3.org/2000/svg"
ElementTree.register_namespace("", ns)
master = ElementTree.parse(brand / "squirrel.svg").getroot()
mark = master.find(f"{{{ns}}}g[@id='agent']")
if mark is None:
    raise ValueError("Missing agent silhouette in brand/squirrel.svg")
shape = ElementTree.tostring(mark, encoding="unicode").strip()
viewbox = master.attrib["viewBox"]
ink = "#171c21"
paper = "#f2f4f5"


def icon(color, inset=False, backdrop=""):
    symbol = f'<g transform="translate(7.2 7.2) scale(.85)">{shape}</g>' if inset else shape
    return (f'<svg xmlns="{ns}" viewBox="{viewbox}" fill="{color}">\n'
            f'  <title>Gitmapp</title>\n{backdrop}{symbol}\n</svg>\n')


# Keep the existing light/dark download URLs usable with the current identity.
(brand / "lockup-light.svg").write_text(icon(ink))
(brand / "lockup-dark.svg").write_text(icon(paper))
# v6.35: siyahtan antrasite biten zemin, ışık süzmeleri ve açık renk sincap silueti.
beam = ('<defs>'
        '<radialGradient id="gm-bg" cx="50%" cy="-8%" r="115%"><stop offset="0" stop-color="#3a3d44"/>'
        '<stop offset=".45" stop-color="#16171a"/><stop offset="1" stop-color="#050506"/></radialGradient>'
        '<linearGradient id="gm-ray" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff" stop-opacity=".34"/>'
        '<stop offset="1" stop-color="#ffffff" stop-opacity="0"/></linearGradient>'
        '<radialGradient id="gm-warm" cx="12%" cy="92%" r="70%"><stop offset="0" stop-color="#ff5a5f" stop-opacity=".5"/>'
        '<stop offset="1" stop-color="#ff5a5f" stop-opacity="0"/></radialGradient>'
        '<radialGradient id="gm-cool" cx="92%" cy="92%" r="70%"><stop offset="0" stop-color="#4f7cff" stop-opacity=".55"/>'
        '<stop offset="1" stop-color="#4f7cff" stop-opacity="0"/></radialGradient>'
        '<filter id="gm-glow" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="2.2"/></filter>'
        '</defs>')
rays = ('<g opacity=".9"><path d="M30 0h10L24 96H4z" fill="url(#gm-ray)"/><path d="M52 0h9L58 96H30z" fill="url(#gm-ray)" opacity=".7"/>'
        '<path d="M70 0h8L96 80v16H74z" fill="url(#gm-ray)" opacity=".55"/></g>')
def tile(shape_markup, clip=""):
    return (f'<svg xmlns="{ns}" viewBox="{viewbox}">\n  <title>Gitmapp</title>\n{beam}\n'
            f'<g {clip}><rect width="96" height="96" fill="url(#gm-bg)"/>{rays}'
            '<rect width="96" height="96" fill="url(#gm-warm)"/><rect width="96" height="96" fill="url(#gm-cool)"/></g>\n'
            f'<g transform="translate(16.6 17.5) scale(.64)" fill="{paper}" filter="url(#gm-glow)" opacity=".55">{shape_markup}</g>\n'
            f'<g transform="translate(16.6 17.5) scale(.64)" fill="{paper}">{shape_markup}</g>\n</svg>\n')
(brand / "mark.svg").write_text(tile(shape, 'clip-path="inset(0 round 48)"'))
(brand / "app-icon.svg").write_text(tile(shape, 'clip-path="inset(0 round 22)"'))
if "--svg-only" in __import__("sys").argv:
    raise SystemExit
CHROME = "google-chrome"
def raster(svg_text, size, out):
    with tempfile.TemporaryDirectory() as directory:
        page = Path(directory) / "i.html"
        page.write_text(f'<html><body style="margin:0;background:transparent"><div style="width:{size}px;height:{size}px">'
                        + svg_text.replace("<svg ", f'<svg width="{size}" height="{size}" ', 1) + "</div></body></html>")
        subprocess.run([CHROME, "--headless=new", "--no-sandbox", "--hide-scrollbars", "--default-background-color=00000000",
                        f"--window-size={size},{size}", f"--screenshot={out}", page.as_uri()], check=True, capture_output=True)
full = tile(shape)  # tam kare: işletim sistemi köşeleri keser
for size in (180, 192, 512):
    raster(full, size, str(root / f"pwa/icon-{size}.png"))
# maskable: sincap güvenli alanın (%80) içinde kalsın
safe = full.replace('translate(16.6 17.5) scale(.64)', 'translate(21.4 22.1) scale(.55)')
for size in (192, 512):
    raster(safe, size, str(root / f"pwa/icon-maskable-{size}.png"))
