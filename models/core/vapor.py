"""Steam plumes, simulated once as a density field, lit, and kept as pictures. The scenes place them on cards; the game can use the same files.

Red holds sunlight that gets through, green holds light from the sky, and alpha holds how much the plume hides.
"""

import numpy as np
from PIL import Image
from scipy import ndimage as nd
from textures import CACHE

NX, NY, NZ = 160, 80, 256


def _noise(rng, cells, shape, billow=False, octaves=4, gain=0.55):
    out, amp, total = np.zeros(shape, np.float32), 1.0, 0.0
    for o in range(octaves):
        n = [max(2, int(c * 2**o)) + 3 for c in cells]
        small = rng.random(n).astype(np.float32)
        grid = [np.linspace(1, m - 2.001, s, dtype=np.float32) for m, s in zip(n, shape)]
        layer = nd.map_coordinates(small, np.meshgrid(*grid, indexing="ij"), order=1 if o > 2 else 3)
        if billow:
            layer = np.abs(layer * 2 - 1)
        out += layer * amp
        total += amp
        amp *= gain
    return out / total


def _march(density, step, direction, reach=26):
    """How much density lies between each cell and the light."""
    d = np.array(direction, float)
    d /= np.linalg.norm(d)
    total = np.zeros_like(density)
    for k in range(1, reach):
        s = 1.6 * k**1.15
        total += nd.shift(density, -d * s, order=1, mode="constant") * (s - 1.6 * (k - 1) ** 1.15)
        if s > 110:
            break
    return total * step


def plume(seed=0, lean=0.35, light=(0.8, 0.45, 0.4), thick=1.0, foot=0.07):
    """A plume that rises from the middle of the lower edge. The axes are right, away and up. Returns a file."""
    key = f"plume3-{seed}-{lean}-{'_'.join(map(str, light))}-{thick}-{foot}.png"
    file = CACHE / "steam" / key
    if file.exists():
        return file
    rng = np.random.default_rng(seed + 11)
    x, y, z = np.meshgrid(np.linspace(-0.5, 0.5, NX, dtype=np.float32), np.linspace(-0.25, 0.25, NY, dtype=np.float32), np.linspace(0, 1.6, NZ, dtype=np.float32), indexing="ij")
    t = z / 1.6
    wander = np.cumsum(nd.gaussian_filter1d(rng.normal(0, 1, NZ), 16)) * 0.012
    wander = (wander - wander[0]) * np.linspace(0, 1, NZ) ** 0.5
    cx = lean * t**1.5 * 0.8 + wander.astype(np.float32)
    r = foot + (0.23 - foot) * t**0.7
    # Lumps push the edge in and out; each is stretched a little by the rise.
    big = _noise(rng, (4, 2, 7), x.shape, True, 3)
    fine = _noise(rng, (10, 5, 17), x.shape, True, 4, 0.6)
    warp = (_noise(rng, (3, 2, 5), x.shape, False, 2) - 0.5) * 0.16 * (0.3 + t)
    dist = np.sqrt((x - cx + warp) ** 2 + (y * 1.1 + warp * 0.6) ** 2) / r
    body = 1.0 - dist + (big - 0.42) * 1.5 * (0.4 + t) + (fine - 0.42) * 0.9
    d = np.clip(body * 2.4, 0, 1) ** 1.3 * (1 - t) ** 0.9 * (foot / r) ** 0.75
    d *= np.clip(t / 0.05, 0, 1) * np.clip((1 - t) / 0.25, 0, 1)
    edge = np.clip((0.5 - np.abs(x)) / 0.08, 0, 1) * np.clip((0.25 - np.abs(y)) / 0.05, 0, 1)
    d = (d * edge * thick).astype(np.float32)
    k = 0.16
    sun = np.exp(-_march(d, k * 0.8, light)) * 0.85 + np.exp(-_march(d, k * 0.16, light)) * 0.15
    sky = np.exp(-_march(d, k * 0.4, (0, -0.1, 1)))
    # Along the view: y runs away from the eye.
    a = 1 - np.exp(-d * k)
    through = np.cumprod(np.concatenate([np.ones((NX, 1, NZ), np.float32), 1 - a[:, :-1]], 1), 1)
    w = a * through
    alpha = w.sum(1)
    img = np.stack([(w * sun).sum(1), (w * sky).sum(1), alpha * 0], -1) / np.maximum(alpha, 1e-4)[..., None]
    img = np.concatenate([img, alpha[..., None]], -1).transpose(1, 0, 2)[::-1]
    file.parent.mkdir(parents=True, exist_ok=True)
    big_ = Image.fromarray((np.clip(img, 0, 1) * 255).astype(np.uint8), "RGBA").resize((NX * 4, NZ * 4), Image.BICUBIC)
    big_.save(file)
    return file


if __name__ == "__main__":
    import sys

    out = Image.new("RGB", (NX * 16, NZ * 4), (40, 60, 66))
    for i in range(4):
        im = Image.open(plume(i, 0.35 if i % 2 else 0.1))
        a = np.asarray(im, float) / 255
        rgb = a[..., :1] * np.array([1.0, 0.75, 0.55]) + a[..., 1:2] * np.array([0.25, 0.32, 0.4])
        out.paste(Image.fromarray((np.clip(rgb, 0, 1) * 255).astype(np.uint8)), (i * NX * 4, 0), im.getchannel("A"))
    out.save(sys.argv[1])
