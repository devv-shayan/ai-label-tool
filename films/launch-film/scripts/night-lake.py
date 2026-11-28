#!/usr/bin/env python3
"""Generate public/night-lake.png: the film's one picture asset (2160 x 1216).

A deterministic moonlit alpine lake, drawn with Pillow and numpy so the file in the repo is the
source, not a stock photo. Kept low-key and cool: the product window sits on top of it, so the
frame has to be interesting at 880 x 495 but never compete with the UI. Run with the film's venv:

    ~/.cinetic-venv/bin/python3 scripts/night-lake.py
"""
from PIL import Image, ImageDraw, ImageFilter
import numpy as np
import math

W, H = 2160, 1216
LAKE = 812
rng = np.random.default_rng(12)
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)

# --- sky: a cool gradient, slightly lifted at the horizon -------------------------------
stops = [
    (0, (2, 5, 8)),
    (380, (4, 10, 16)),
    (620, (7, 19, 25)),
    (730, (15, 37, 44)),
    (812, (24, 51, 56)),
]
sky = np.zeros((H, W, 3), dtype=np.float32)
sky[:] = np.array(stops[0][1], dtype=np.float32)
for i in range(len(stops) - 1):
    y0, c0 = stops[i]
    y1, c1 = stops[i + 1]
    m = (yy >= y0) & (yy < y1)
    t = np.clip((yy - y0) / (y1 - y0), 0, 1)[..., None]
    band = np.array(c0, dtype=np.float32) * (1 - t) + np.array(c1, dtype=np.float32) * t
    sky = np.where(m[..., None], band, sky)
sky[yy >= stops[-1][0]] = np.array(stops[-1][1], dtype=np.float32)

# soft cloud veils
cloud = np.zeros((H, W), dtype=np.float32)
for cx, cy, sx, sy, amp in [
    (430, 300, 780, 110, 0.50),
    (1350, 190, 600, 80, 0.32),
    (1000, 470, 900, 70, 0.42),
    (1850, 430, 480, 80, 0.20),
]:
    cloud += amp * np.exp(-(((xx - cx) / sx) ** 2 + ((yy - cy) / sy) ** 2))
cf = Image.fromarray((np.clip(cloud, 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(40))
cloud = np.asarray(cf, dtype=np.float32) / 255
sky += (cloud[..., None] - 0.22) * np.array([8, 15, 17], dtype=np.float32) * 0.55

# a neutral lift under the moon, not a glow
sky += (
    np.clip(1 - np.sqrt(((xx - 1480) / 820) ** 2 + ((yy - 680) / 360) ** 2), 0, 1)[..., None]
    * np.array([10, 20, 21], dtype=np.float32)
    * 0.60
)
sky = np.clip(sky, 0, 255)
im = Image.fromarray(sky.astype(np.uint8)).convert('RGBA')
d = ImageDraw.Draw(im)

# --- stars, moon -------------------------------------------------------------------------
for _ in range(480):
    sx = int(rng.integers(0, W))
    sy = int(rng.integers(0, 680))
    if ((sx - 1480) ** 2 + (sy - 270) ** 2) < 180**2:
        continue
    b = float(rng.uniform(0.03, 0.5) ** 1.4)
    r = 1 if rng.random() < 0.92 else 2
    v = int(80 + 160 * b)
    d.ellipse((sx, sy, sx + r, sy + r), fill=(v, v + 3, v + 3, 255))

mx, my, mr = 1480, 272, 50
halo = Image.new('RGBA', (W, H), (0, 0, 0, 0))
hd = ImageDraw.Draw(halo)
for rr in range(mr * 8, mr, -2):
    t = (rr - mr) / (mr * 7)
    a = int(6 * (1 - t) ** 3)
    hd.ellipse((mx - rr, my - rr, mx + rr, my + rr), fill=(130, 166, 163, a))
halo = halo.filter(ImageFilter.GaussianBlur(14))
im = Image.alpha_composite(im, halo)

moon = Image.new('RGBA', (W, H), (0, 0, 0, 0))
md = ImageDraw.Draw(moon)
md.ellipse((mx - mr, my - mr, mx + mr, my + mr), fill=(220, 230, 224, 255))
rrng = np.random.default_rng(5)
for _ in range(14):
    ox = float(rrng.normal(0, mr * 0.38))
    oy = float(rrng.normal(0, mr * 0.38))
    rx = float(rrng.uniform(mr * 0.08, mr * 0.28))
    ry = rx * float(rrng.uniform(0.6, 1.1))
    md.ellipse((mx + ox - rx, my + oy - ry, mx + ox + rx, my + oy + ry), fill=(188, 203, 196, 36))
moon = moon.filter(ImageFilter.GaussianBlur(1.8))
im = Image.alpha_composite(im, moon)

shade = Image.new('RGBA', (W, H), (0, 0, 0, 0))
sd = ImageDraw.Draw(shade)
sd.ellipse((mx - mr + 6, my - mr + 10, mx + mr + 12, my + mr + 14), fill=(10, 18, 20, 26))
shade = shade.filter(ImageFilter.GaussianBlur(6))
im = Image.alpha_composite(im, shade).convert('RGB')
d = ImageDraw.Draw(im)


def ridge(base, peaks, color, rim=(58, 78, 78), rim_a=0.0, rough=6, seed=1):
    """One silhouette: gaussian peaks plus low-amplitude fractal detail; optional soft moon rim."""
    rrng = np.random.default_rng(seed)
    n = W // 5 + 8
    x = np.linspace(0, W, n)
    y = np.full(n, base, dtype=np.float32)
    for px, ph, pw in peaks:
        y -= ph * np.exp(-((x - px) / pw) ** 2)
    detail = np.zeros(n, dtype=np.float32)
    for k in range(6):
        freq = 2 ** (k + 1)
        ph = rrng.uniform(0, 2 * np.pi)
        detail += rough * (1 / (k + 1)) * np.sin(x / W * 2 * np.pi * freq * 4.1 + ph)
    y = np.clip(y + detail, 60, H)
    pts = list(zip(x, y))
    d.polygon([(0, H)] + pts + [(W, H)], fill=color)
    if rim_a <= 0:
        return None
    rim_im = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    rd = ImageDraw.Draw(rim_im)
    for i in range(len(pts) - 1):
        x1, y1 = pts[i]
        x2, y2 = pts[i + 1]
        slope = (y2 - y1) / (x2 - x1 + 1e-6)
        if slope > 0.02:
            rd.line((x1, y1, x2, y2), fill=(*rim, int(255 * rim_a * min(1, slope * 2.5))), width=3)
    return rim_im.filter(ImageFilter.GaussianBlur(2.5))


# far ridge
rim = ridge(
    748,
    [(160, 100, 250), (440, 165, 280), (780, 75, 220), (1080, 125, 320), (1430, 95, 240), (1800, 130, 330), (2070, 70, 180)],
    (10, 23, 28),
    (60, 82, 81),
    0.10,
    7,
    3,
)
if rim:
    im = Image.alpha_composite(im.convert('RGBA'), rim).convert('RGB')
    d = ImageDraw.Draw(im)

# haze between the ridges
haze = Image.new('RGBA', (W, H), (0, 0, 0, 0))
hd = ImageDraw.Draw(haze)
hd.rectangle((0, 735, W, 800), fill=(22, 46, 49, 40))
haze = haze.filter(ImageFilter.GaussianBlur(20))
im = Image.alpha_composite(im.convert('RGBA'), haze).convert('RGB')
d = ImageDraw.Draw(im)

# middle ridge
rim = ridge(
    812,
    [(260, 125, 220), (610, 90, 200), (930, 145, 280), (1280, 75, 250), (1650, 125, 310), (2010, 90, 250)],
    (7, 16, 21),
    (48, 68, 69),
    0.08,
    6,
    9,
)
if rim:
    im = Image.alpha_composite(im.convert('RGBA'), rim).convert('RGB')
    d = ImageDraw.Draw(im)

# low mist above the water
mist = Image.new('RGBA', (W, H), (0, 0, 0, 0))
md2 = ImageDraw.Draw(mist)
md2.rectangle((0, 798, W, 852), fill=(30, 56, 59, 58))
mist = mist.filter(ImageFilter.GaussianBlur(22))
im = Image.alpha_composite(im.convert('RGBA'), mist).convert('RGB')
d = ImageDraw.Draw(im)

# near ridge
ridge(
    860,
    [(110, 80, 230), (470, 145, 250), (850, 65, 210), (1210, 130, 260), (1560, 60, 230), (1920, 120, 310)],
    (4, 10, 14),
    None,
    0,
    5,
    21,
)

# --- lake -------------------------------------------------------------------------------
arr = np.asarray(im, dtype=np.float32).copy()
refl = np.zeros_like(arr)
for j in range(LAKE, H):
    src = max(0, 2 * LAKE - j - 1)
    refl[j] = arr[src]
refl[LAKE:] = refl[LAKE:] * np.array([0.44, 0.62, 0.66]) + np.array([1, 4, 5])
lake = np.asarray(
    Image.fromarray(np.clip(refl[LAKE:], 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(11)),
    dtype=np.float32,
)
for j in range(2, lake.shape[0] - 2):
    lake[j] = lake[j] * 0.5 + (lake[j - 1] + lake[j - 2] + lake[j + 1] + lake[j + 2]) * 0.125
arr[LAKE:] = lake
depth2 = np.clip((yy[LAKE:] - LAKE) / (H - LAKE), 0, 1)
arr[LAKE:] = arr[LAKE:] * (1 - 0.42 * depth2[..., None])


def noise(shape, scale, seed):
    nrng = np.random.default_rng(seed)
    small = nrng.normal(size=(max(2, shape[0] // scale[1]), max(2, shape[1] // scale[0])))
    img = Image.fromarray(((small - small.min()) / (np.ptp(small) + 1e-9) * 255).astype(np.uint8))
    img = img.resize((shape[1], shape[0]), Image.Resampling.BICUBIC)
    img = img.filter(ImageFilter.GaussianBlur(max(1, scale[0] // 4)))
    return np.asarray(img, dtype=np.float32) / 255


# wave bands: a slow sinusoid in y, bent by smooth horizontal noise
band = np.sin((yy[LAKE:] - LAKE) * 0.11 + noise((H - LAKE, W), (400, 9), 61) * 5.5 + xx[LAKE:] * 0.0025)
band = np.clip((band - 0.35) / 1.6, 0, 1)
patch = noise((H - LAKE, W), (240, 8), 62)
glint = np.clip((patch - 0.55) * 2.2, 0, 1) * np.clip((band - 0.1) * 1.5, 0, 1)
fade = 1 - 0.60 * depth2

# the moon's path on the water
path = np.zeros((H - LAKE, W), dtype=np.float32)
for j in range(H - LAKE):
    y0 = LAKE + j
    t = j / (H - LAKE)
    cx = mx + int(20 * math.sin(y0 * 0.021) + 7 * math.sin(y0 * 0.073))
    wdt = 36 + 180 * t
    g = np.exp(-((xx[y0] - cx) / wdt) ** 2)
    wave = 0.5 + 0.5 * np.sin(y0 * 0.13 + math.sin(y0 * 0.028) * 2.0)
    path[j] = g * (0.35 + 0.65 * wave) * (1 - 0.50 * t)

light = (glint * 0.55 + path * 0.62) * fade
light_im = Image.fromarray((light * 255).clip(0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(2.0))
light = np.asarray(light_im, dtype=np.float32) / 255
arr[LAKE:] = np.clip(arr[LAKE:] + light[..., None] * np.array([90, 112, 108], dtype=np.float32) * 0.55, 0, 255)
arr[LAKE:] = np.clip(arr[LAKE:] + path[..., None] * np.array([105, 124, 116], dtype=np.float32) * 0.22, 0, 255)

# horizon seam
arr[LAKE - 2:LAKE + 10] = arr[LAKE - 2:LAKE + 10] * 0.92 + np.array([18, 36, 38], dtype=np.float32) * 0.08

# grain and vignette
arr = np.clip(arr + rng.normal(0, 2.0, (H, W, 1)).astype(np.float32), 0, 255)
r = np.sqrt(((xx - W / 2) / (W * 0.72)) ** 2 + ((yy - H / 2) / (H * 0.72)) ** 2)
arr *= np.clip(1 - 0.22 * np.clip(r - 0.6, 0, 2) ** 1.5, 0, 1)[..., None]
Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8)).save('public/night-lake.png', optimize=True)
print('night-lake.png: 2160x1216 written')
