"""Generate the Crocport logo (SVG + PNG/ICO) from one shared geometry."""
import math, os, sys
from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
C1, C2 = (54, 226, 168), (42, 127, 255)   # croc green -> port blue
CX, CY, R, W = 120, 128, 56, 22
A = 38
DOT = (190, 128, 12)

def pt(a):
    return CX + R * math.cos(math.radians(a)), CY + R * math.sin(math.radians(a))

def svg():
    x1, y1 = pt(-A); x2, y2 = pt(A)
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="rgb{C1}"/><stop offset="1" stop-color="rgb{C2}"/></linearGradient></defs>
<rect width="256" height="256" rx="58" fill="url(#g)"/>
<path d="M{x1:.1f} {y1:.1f} A{R} {R} 0 1 0 {x2:.1f} {y2:.1f}" fill="none" stroke="#fff" stroke-width="{W}" stroke-linecap="round"/>
<circle cx="{DOT[0]}" cy="{DOT[1]}" r="{DOT[2]}" fill="#fff"/>
</svg>
'''

def png(size):
    S = 4 * 256
    k = S / 256
    img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    grad = Image.new("RGBA", (S, S))
    gp = grad.load()
    for y in range(S):
        for x in range(S):
            t = (x + y) / (2 * S)
            gp[x, y] = tuple(int(C1[i] + (C2[i] - C1[i]) * t) for i in range(3)) + (255,)
    mask = Image.new("L", (S, S), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, S - 1, S - 1), radius=58 * k, fill=255)
    img.paste(grad, (0, 0), mask)
    d = ImageDraw.Draw(img)
    Ro = R + W / 2
    bbox = ((CX - Ro) * k, (CY - Ro) * k, (CX + Ro) * k, (CY + Ro) * k)
    d.arc(bbox, A, 360 - A, fill="white", width=int(W * k))
    for a in (-A, A):
        x, y = pt(a)
        r = W * k / 2
        d.ellipse((x * k - r, y * k - r, x * k + r, y * k + r), fill="white")
    x, y, r = DOT[0] * k, DOT[1] * k, DOT[2] * k
    d.ellipse((x - r, y - r, x + r, y + r), fill="white")
    return img.resize((size, size), Image.LANCZOS)

if __name__ == "__main__":
    os.makedirs(f"{ROOT}/icons", exist_ok=True)
    open(f"{ROOT}/ui/logo.svg", "w").write(svg())
    big = png(512)
    big.save(f"{ROOT}/icons/icon.png")
    png(32).save(f"{ROOT}/icons/32x32.png")
    png(128).save(f"{ROOT}/icons/128x128.png")
    big.save(f"{ROOT}/icons/icon.ico", sizes=[(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)])
    print("ok")
