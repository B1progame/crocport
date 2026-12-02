"""Wizard artwork for the Crocport installer (dark gradient, glow, logo tile)."""
import os, sys, math
from PIL import Image, ImageDraw, ImageFilter, ImageFont
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import make_icons as mi

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "installer")
FONT = "C:/Windows/Fonts/segoeuib.ttf"; FONT2 = "C:/Windows/Fonts/segoeui.ttf"

def big(w, h):
    img = Image.new("RGB", (w, h), (8, 10, 14))
    px = img.load()
    for y in range(h):
        for x in range(w):
            t = y / h
            px[x, y] = (int(8 + 6 * t), int(10 + 8 * t), int(14 + 14 * t))
    glow = Image.new("RGB", (w, h), (0, 0, 0))
    g = ImageDraw.Draw(glow)
    g.ellipse((-w * .4, -h * .1, w * 1.1, h * .5), fill=(30, 150, 120))
    g.ellipse((w * .1, h * .6, w * 1.6, h * 1.2), fill=(30, 80, 200))
    glow = glow.filter(ImageFilter.GaussianBlur(w * .28))
    img = Image.blend(img, Image.composite(glow, img, Image.new("L", (w, h), 255)), 0.55)
    tile = mi.png(int(w * .42))
    tx = (w - tile.width) // 2; ty = int(h * .24)
    sh = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    ImageDraw.Draw(sh).rounded_rectangle((tx, ty + 10, tx + tile.width, ty + tile.height + 10), radius=tile.width * .23, fill=(54, 226, 168, 120))
    sh = sh.filter(ImageFilter.GaussianBlur(w * .07))
    img = Image.alpha_composite(img.convert("RGBA"), sh)
    img.alpha_composite(tile, (tx, ty))
    d = ImageDraw.Draw(img)
    f1 = ImageFont.truetype(FONT, int(w * .16)); f2 = ImageFont.truetype(FONT2, int(w * .075))
    for text, f, y, col in (("Crocport", f1, ty + tile.height + h * .05, (240, 244, 250)), ("Send anything. Instantly.", f2, ty + tile.height + h * .05 + w * .2, (140, 152, 168))):
        tw = d.textlength(text, font=f)
        d.text(((w - tw) / 2, y), text, font=f, fill=col)
    return img.convert("RGB")

os.makedirs(OUT, exist_ok=True)
for w, h in ((164, 314), (246, 471), (328, 628)):
    big(w, h).save(f"{OUT}/wizard_{w}.bmp")
for s in (55, 83, 110):
    bg = Image.new("RGB", (s, s), (255, 255, 255))
    t = mi.png(int(s * .82)); bg.paste(t, ((s - t.width) // 2, (s - t.height) // 2), t)
    bg.save(f"{OUT}/small_{s}.bmp")
print("art ok")
