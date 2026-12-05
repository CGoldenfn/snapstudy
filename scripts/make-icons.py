"""Regenerates the PWA icons in public/icons. Run: python3 scripts/make-icons.py (needs Pillow)."""
from pathlib import Path
from PIL import Image, ImageDraw

BG = (14, 18, 23, 255)        # slate, matches --bg in dark mode
ACCENT = (245, 184, 61, 255)  # highlighter amber
INK = (238, 241, 245, 255)
OUT = Path(__file__).resolve().parent.parent / "public" / "icons"


def draw_icon(size: int, inset: float, rounded: bool) -> Image.Image:
    """inset = fraction of the canvas kept clear around the glyph (larger for maskable icons)."""
    s = size * 4  # supersample, then downscale for clean edges
    img = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    if rounded:
        d.rounded_rectangle([0, 0, s - 1, s - 1], radius=int(s * 0.225), fill=BG)
    else:
        d.rectangle([0, 0, s, s], fill=BG)

    a, b = s * inset, s * (1 - inset)      # glyph box
    span = b - a
    w = span * 0.085                        # stroke width
    arm = span * 0.27                       # corner arm length
    r = int(w / 2)

    def bar(x0, y0, x1, y1, fill):
        d.rounded_rectangle([x0, y0, x1, y1], radius=r, fill=fill)

    # Viewfinder corners
    for cx, sx in ((a, 1), (b, -1)):
        for cy, sy in ((a, 1), (b, -1)):
            x0, x1 = sorted((cx, cx + sx * arm))
            y0, y1 = sorted((cy, cy + sy * w))
            bar(x0, y0, x1, y1, ACCENT)
            x0, x1 = sorted((cx, cx + sx * w))
            y0, y1 = sorted((cy, cy + sy * arm))
            bar(x0, y0, x1, y1, ACCENT)

    # Three lines of "notes"
    lx = a + span * 0.24
    for i, frac in enumerate((0.52, 0.52, 0.32)):
        y = a + span * (0.34 + i * 0.16) - w / 2
        bar(lx, y, lx + span * frac, y + w, INK)

    return img.resize((size, size), Image.LANCZOS)


OUT.mkdir(parents=True, exist_ok=True)
draw_icon(192, 0.22, rounded=True).save(OUT / "icon-192.png")
draw_icon(512, 0.22, rounded=True).save(OUT / "icon-512.png")
draw_icon(512, 0.29, rounded=False).save(OUT / "icon-maskable-512.png")
draw_icon(180, 0.22, rounded=False).convert("RGB").save(OUT / "apple-touch-icon.png")
ico = draw_icon(256, 0.2, rounded=True)
ico.save(OUT.parent.parent / "app" / "favicon.ico", sizes=[(16, 16), (32, 32), (48, 48)])
print("icons written to", OUT)
