"""Paints the lit rooms seen through windows: curtains, shelves, lamps and the odd silhouette, as one sheet of small pictures."""

import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from textures import CACHE

COLUMNS, ROWS, SIZE = 6, 4, 256


def sheet():
    file = CACHE / "rooms-3.png"
    if file.exists():
        return file
    rng = np.random.default_rng(6)
    out = Image.new("RGB", (COLUMNS * SIZE, ROWS * SIZE))
    for i in range(COLUMNS * ROWS):
        out.paste(_room(rng, i), (i % COLUMNS * SIZE, i // COLUMNS * SIZE))
    CACHE.mkdir(parents=True, exist_ok=True)
    out.save(file)
    return file


def _room(rng, i):
    k = 2
    n = SIZE * k
    y, x = np.mgrid[0:1 : n * 1j, 0:1 : n * 1j]
    wall = np.array([[226, 150, 70], [236, 168, 88], [214, 132, 62], [240, 180, 104]][rng.integers(4)], float)
    lamp = rng.uniform(0.25, 0.75), rng.uniform(0.12, 0.3)
    glow = np.exp(-(((x - lamp[0]) / 0.36) ** 2 + ((y - lamp[1]) / 0.42) ** 2))
    shade = 0.30 + 0.85 * glow - 0.18 * np.clip(y - 0.6, 0, 1)
    img = Image.fromarray(np.clip(wall * shade[..., None], 0, 255).astype(np.uint8))
    d = ImageDraw.Draw(img, "RGBA")
    P = lambda *v: [q * n for q in v]
    dark = lambda a: (38, 18, 8, int(a))
    # Ceiling line and the far corner of the room.
    c = rng.uniform(0.2, 0.8)
    d.polygon(P(0, 0, 1, 0, c + 0.25, 0.1, c - 0.25, 0.1), fill=(60, 30, 12, 90))
    d.line(P(c + 0.25, 0.1, c + 0.25, 1), fill=dark(60), width=3)
    kind = i % 6
    if kind in (0, 3):  # shelves
        x0 = rng.uniform(0.05, 0.5)
        for s in np.arange(0.3, 0.9, 0.14):
            d.rectangle(P(x0, s, x0 + 0.42, s + 0.014), fill=dark(200))
            q = x0
            while q < x0 + 0.4:
                w, h = rng.uniform(0.012, 0.045), rng.uniform(0.04, 0.115)
                d.rectangle(P(q, s - h, q + w, s), fill=dark(rng.uniform(80, 210)))
                q += w + rng.uniform(0.002, 0.03)
    if kind == 1:  # a doorway and a picture
        d.rectangle(P(0.58, 0.28, 0.8, 1.0), fill=dark(130))
        d.rectangle(P(0.16, 0.34, 0.36, 0.5), fill=dark(110))
        d.rectangle(P(0.18, 0.36, 0.34, 0.48), fill=(210, 170, 110, 130))
    if kind == 2:  # plants on the sill
        for _ in range(26):
            a, b = rng.uniform(0.1, 0.55), rng.uniform(0.58, 0.95)
            r = rng.uniform(0.012, 0.045)
            d.ellipse(P(a - r, b - r * 1.6, a + r, b + r), fill=(20, 34, 14, 190))
    if kind == 4:  # machinery
        for r, a in ((0.24, 210), (0.2, 0), (0.06, 220)):
            box = P(0.55 - r, 0.66 - r, 0.55 + r, 0.66 + r)
            d.ellipse(box, outline=dark(a), width=int(0.03 * n)) if r > 0.1 else d.ellipse(box, fill=dark(a))
        d.line(P(0.55, 0.42, 0.55, 0.9), fill=dark(200), width=10)
        d.line(P(0.31, 0.66, 0.79, 0.66), fill=dark(200), width=10)
        d.rectangle(P(0, 0.88, 1, 1), fill=dark(210))
    if kind == 5:  # a table under the lamp
        d.rectangle(P(0.2, 0.76, 0.85, 0.79), fill=dark(220))
        for a in (0.25, 0.8):
            d.rectangle(P(a, 0.78, a + 0.015, 1), fill=dark(200))
    if i % 4 in (1, 2):  # somebody is home
        a, b, s = rng.uniform(0.25, 0.72), rng.uniform(0.42, 0.52), rng.uniform(0.85, 1.15)
        f = (28, 12, 8, 245)
        d.ellipse(P(a - 0.052 * s, b - 0.07 * s, a + 0.052 * s, b + 0.07 * s), fill=f)
        d.rectangle(P(a - 0.022 * s, b, a + 0.022 * s, b + 0.12 * s), fill=f)
        d.rounded_rectangle(P(a - 0.13 * s, b + 0.095 * s, a + 0.13 * s, 1.2), radius=0.07 * n, fill=f)
    d.ellipse(P(lamp[0] - 0.05, lamp[1] - 0.03, lamp[0] + 0.05, lamp[1] + 0.03), fill=(255, 244, 214, 255))
    d.line(P(lamp[0], 0, lamp[0], lamp[1]), fill=dark(150), width=2)
    if rng.random() < 0.6:  # curtains
        for side in (0, 1):
            w = rng.uniform(0.07, 0.2)
            for j in range(14):
                q = w * j / 14
                a = 120 + 70 * (j % 2) + rng.uniform(-20, 20)
                p0 = q if side == 0 else 1 - q - w / 14
                d.rectangle(P(p0, 0, p0 + w / 14 + 0.002, 1), fill=(120, 58, 26, int(a)))
    img = img.filter(ImageFilter.GaussianBlur(2.2 * k))
    return img.resize((SIZE, SIZE), Image.LANCZOS)
