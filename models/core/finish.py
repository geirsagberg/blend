"""From the raw render to the picture: tone curve, glow, grade and a little paint in the distance."""

import numpy as np
import OpenEXR
from PIL import Image
from scipy import ndimage as nd

LUMA = np.array([0.2126, 0.7152, 0.0722], np.float32)


def read(file):
    with OpenEXR.File(str(file)) as f:
        ch = {k: v.pixels.astype(np.float32) for part in f.parts for k, v in part.channels.items()}
    rgb = next(v for k, v in ch.items() if "Combined" in k)
    z = next((v for k, v in ch.items() if "Depth" in k or k.endswith((".Z", ".V"))), None)
    assert z is not None, f"no depth among {list(ch)}"
    return rgb[..., :3], (z if z.ndim == 2 else z[..., 0])


def tone(x, white=6.0):
    """A filmic shoulder. Middle gray stays where it is and only lamps reach white."""
    x = np.maximum(x, 0)
    a, b, c, d, e = 2.51, 0.03, 2.43, 0.59, 0.14
    f = lambda v: v * (a * v + b) / (v * (c * v + d) + e)
    return f(x * 0.62) / f(white * 0.62)


def srgb(x):
    x = np.clip(x, 0, 1)
    return np.where(x <= 0.0031308, x * 12.92, 1.055 * x ** (1 / 2.4) - 0.055)


def finish(raw, out, grade):
    rgb, z = read(raw)
    clay = grade is None
    grade = {"exposure": 1.25, "contrast": 0.45} if clay else grade
    rgb = np.nan_to_num(rgb) * grade.get("exposure", 1.0)
    h, w = z.shape
    if glow := grade.get("glow", 0.0):
        bright = rgb * np.clip((rgb @ LUMA)[..., None] - grade.get("glow_from", 1.0), 0, 8) / ((rgb @ LUMA)[..., None] + 1e-6)
        halo = sum(np.stack([nd.gaussian_filter(bright[..., k], w * s) for k in range(3)], -1) * a for s, a in ((0.003, 0.5), (0.012, 0.3), (0.045, 0.2)))
        rgb = rgb + halo * glow
    x = tone(rgb, grade.get("white", 6.0))
    if not clay:
        y = (x @ LUMA)[..., None]
        x = y + (x - y) * grade.get("saturation", 1.0)
        lift, gain = np.array(grade.get("shadows", (0, 0, 0))), np.array(grade.get("lights", (1, 1, 1)))
        x = x * gain + lift * (1 - y) ** 3
    img = srgb(x)
    if (c := grade.get("contrast", 0.0)) != 0:
        s = img * img * (3 - 2 * img)
        img = img + (s - img) * c
    if not clay and grade.get("paint", 0):
        img = paint(img, z, grade["paint"], grade.get("paint_from", 40.0), grade.get("paint_full", 300.0))
    if v := grade.get("vignette", 0.0):
        yy, xx = np.mgrid[-1 : 1 : h * 1j, -1 : 1 : w * 1j]
        img = img * (1 - v * np.clip((xx**2 + yy**2) / 2, 0, 1) ** 1.5)[..., None]
    Image.fromarray((np.clip(img, 0, 1) * 255 + 0.5).astype(np.uint8)).save(out, quality=86, method=6)


def paint(img, z, size, near, full):
    """Kuwahara strokes: flat patches with firm edges. Near things keep their texture."""
    w = img.shape[1]
    r = size * w / 1920
    t = np.clip((np.log(np.clip(z, 1, 1e6)) - np.log(near)) / (np.log(full) - np.log(near)), 0, 1)
    t = nd.gaussian_filter(t.astype(np.float32), 1.5 * w / 1920)[..., None]
    k = int(np.ceil(r * 2.2))
    yy, xx = np.mgrid[-k : k + 1, -k : k + 1]
    a = np.arctan2(yy, xx)
    best = np.zeros_like(img)
    total = np.zeros(img.shape[:2] + (1,), np.float32)
    for i in range(8):
        c = 2 * np.pi * i / 8
        d = np.angle(np.exp(1j * (a - c)))
        kern = np.exp(-(xx**2 + yy**2) / (2 * r * r)) * np.exp(-((d / 0.5) ** 2))
        kern[k, k] = kern.max()
        kern = (kern / kern.sum()).astype(np.float32)
        from scipy.signal import fftconvolve

        blur = lambda q: fftconvolve(np.pad(q, k, mode="edge"), kern, mode="valid")
        mean = np.stack([blur(img[..., j]) for j in range(3)], -1)
        var = sum(np.maximum(blur(img[..., j] ** 2) - mean[..., j] ** 2, 0) for j in range(3))
        weight = (1 / (1e-5 + var) ** 3)[..., None]
        weight = weight / 1e12
        best += mean * weight
        total += weight
    flat = best / np.maximum(total, 1e-30)
    return img * (1 - t) + flat * t
