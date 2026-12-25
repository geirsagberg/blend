"""The estuary: water, hillsides and the parts of the city that are too far away to model window by window."""

import math

import numpy as np
from mathutils import Vector, noise
from mesh import Mesh, smoothstep


def fbm(x, y, scale, seed=0.0, octaves=5):
    """Rolling noise around zero."""
    x, y = np.broadcast_arrays(np.asarray(x, float), np.asarray(y, float))
    out = np.array([noise.fractal(Vector((a / scale + seed, b / scale - seed, seed * 1.7)), 0.9, 2.1, octaves) for a, b in zip(x.ravel(), y.ravel())])
    return out.reshape(x.shape)


def terrain(name, height, x0, x1, y0, y1, step, mat):
    xs, ys = np.arange(x0, x1 + step, step), np.arange(y0, y1 + step, step)
    x, y = np.meshgrid(xs, ys, indexing="ij")
    z = height(x, y)
    return Mesh(name).grid(np.stack([x, y, z], -1), mat, uv=np.stack([x, y], -1), vary=0.5).build()


def water(z, size=9000, mat="water", center=(0, 3000)):
    m = Mesh("water")
    x, y = center
    m.add([(x - size, y - size, z), (x + size, y - size, z), (x + size, y + size, z), (x - size, y + size, z)], [(0, 1, 2, 3)], mat)
    return m.build()


def quarter(name, height, spots, mat="far_concrete", top="far_roof", size=(9, 20), floors=(2, 6), face=None, seed=0, green=0.0, steps=2):
    """Many blocks on a hillside. Each stands into the slope and steps back as it rises. `face` turns them, in radians, by position."""
    rng = np.random.default_rng(seed)
    m = Mesh(name, seed)
    for x, y in spots:
        z = float(height(np.array([x]), np.array([y]))[0])
        w, d = rng.uniform(*size), rng.uniform(size[0], size[1] * 0.7)
        rz = (face(x, y) if face else 0) + rng.normal(0, 0.06)
        n = int(rng.integers(floors[0], floors[1] + 1))
        base, lift = -14.0, 0.0
        for k in range(int(rng.integers(1, steps + 1))):
            h = 3.2 * max(1, n - k * 2)
            m.at(x, y, z, rz=rz)
            shift = k * d * 0.22
            m.slab(-w / 2 + k * w * 0.12, w / 2 - k * w * 0.1, -d / 2 + shift, d / 2, base, lift + h, mat, vary=rng.random())
            m.slab(-w / 2 + k * w * 0.12 - 0.25, w / 2 - k * w * 0.1 + 0.25, -d / 2 + shift - 0.25, d / 2 + 0.2, lift + h, lift + h + 0.9, top)
            if rng.random() < green:
                for _ in range(3):
                    m.ball((rng.uniform(-w / 2, w / 2) * 0.8, -d / 2 + shift + rng.uniform(0.6, 2.5), lift + h + 1.2), (rng.uniform(1, 2.2), rng.uniform(0.8, 1.6), rng.uniform(0.8, 1.7)), "far_leaf", 7, 5)
            if rng.random() < 0.35:
                m.slab(-1.2, 1.2, d * 0.1, d * 0.1 + 2.4, lift + h + 0.9, lift + h + 3.4, mat)
            base = lift + h
            lift += h
    return m.build()


def scatter(n, x0, x1, y0, y1, gap, seed=0, keep=None):
    """Spots at least `gap` apart."""
    rng = np.random.default_rng(seed)
    out = np.empty((0, 2))
    for _ in range(n * 6):
        p = np.array([rng.uniform(x0, x1), rng.uniform(y0, y1)])
        if keep and not keep(*p):
            continue
        if len(out) and np.hypot(*(out - p).T).min() < gap:
            continue
        out = np.vstack([out, p])
        if len(out) >= n:
            break
    return out


def hill(foot, slope, top):
    """A smooth rise from `foot` over a distance of `slope` to a height of `top`."""
    return lambda t: smoothstep((np.asarray(t) - foot) / slope) * top


def ridge(name, distance, x0, x1, peak, seed, mat="far_land", base=-60, n=160, depth=600, rough=1.0):
    """A range of hills across the view."""
    x = np.linspace(x0, x1, n)
    crest = peak * (0.62 + 0.5 * rough * fbm(x, np.zeros(n), (x1 - x0) / 5, seed, 6))
    fade = np.sin(np.linspace(0.12, math.pi - 0.12, n)) ** 0.6
    rows = []
    for t in np.linspace(0, 1, 14):
        y = distance + depth * t
        lump = 1 + 0.25 * fbm(x, np.full(n, y), depth / 3, seed + 3)
        rows.append(np.stack([x, np.full(n, y), base + (crest * fade - base) * math.sin(t * math.pi / 2) ** 0.8 * np.where(t < 1, lump * 0.9 + 0.1, 1)], -1))
    return Mesh(name).grid(np.array(rows).transpose(1, 0, 2), mat, vary=0.5).build()
