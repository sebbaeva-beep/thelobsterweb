# Turns photos into the faint ink halftone used for the background pixel images.
# Usage: python3 tools/halftone.py BUS.png WORKERS.png assets/img
import sys
from PIL import Image, ImageDraw, ImageFilter
import numpy as np
bus_src, workers_src, outdir = sys.argv[1:4]
INK = (50, 60, 65)

def save_ink(alpha, path, w):
    a = Image.fromarray(alpha.astype('uint8'), 'L')
    a = a.resize((w, round(a.height * w / a.width)), Image.LANCZOS)
    rgba = Image.new('RGBA', a.size, INK + (0,)); rgba.putalpha(a)
    rgba.save(path, optimize=True)
    print(path, rgba.size)

# bus: already halftone -> white dots become ink, keep its own alpha
bus = Image.open(bus_src).convert('RGBA')
arr = np.asarray(bus).astype(float)
lum = arr[..., :3].mean(axis=2) / 255
save_ink((1 - lum) * arr[..., 3], f'{outdir}/pixel-bus.png', 700)

# workers: simplify + convert to the same dot halftone
w = Image.open(workers_src).convert('L').filter(ImageFilter.GaussianBlur(1.2))
L = np.asarray(w).astype(float)
d = np.clip((112 - L) / (112 - 48), 0, 1)
cell = 8; S = 3
H, W = d.shape
out = Image.new('L', (W * S, H * S), 0)
dr = ImageDraw.Draw(out)
for y in range(0, H - cell + 1, cell):
    for x in range(0, W - cell + 1, cell):
        v = d[y:y + cell, x:x + cell].mean()
        if v < 0.06: continue
        r = (v ** 0.6) * cell * 0.62 * S
        cx, cy = (x + cell / 2) * S, (y + cell / 2) * S
        dr.ellipse([cx - r, cy - r, cx + r, cy + r], fill=255)
out = out.resize((W, H), Image.LANCZOS)
save_ink(np.asarray(out).astype(float), f'{outdir}/pixel-workers.png', 700)
