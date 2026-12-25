"""Leaves by the thousand: citrus in planters, garden trees, shrubs and trailing vines."""

import math
from functools import lru_cache

import numpy as np
from mesh import TAU, Mesh, catmull, unit, vec


def leaves(m, points, outward, size, mat, droop=0.3, spread=0.8, shape=0.42):
    """One folded leaf at each point, facing roughly `outward`."""
    n = len(points)
    if not n:
        return
    rng = m.rng
    out = outward + rng.normal(0, spread, (n, 3)) * 0.6
    out /= np.linalg.norm(out, axis=1, keepdims=True) + 1e-9
    d = np.cross(out, rng.normal(0, 1, (n, 3)))
    d[:, 2] -= droop
    d /= np.linalg.norm(d, axis=1, keepdims=True) + 1e-9
    s = np.cross(d, out)
    s /= np.linalg.norm(s, axis=1, keepdims=True) + 1e-9
    o = np.cross(s, d)
    L = size * rng.uniform(0.65, 1.2, (n, 1))
    W = L * shape
    p = np.asarray(points)
    # Stem, two shoulders, midrib and tip: four triangles with a fold.
    v = np.stack([p, p + d * L * 0.42 + s * W * 0.5 + o * L * 0.08, p + d * L * 0.5, p + d * L * 0.42 - s * W * 0.5 + o * L * 0.08, p + d * L - o * L * 0.12], 1)
    b = np.arange(n)[:, None] * 5
    f = np.concatenate([b + [0, 1, 2], b + [0, 2, 3], b + [1, 4, 2], b + [3, 2, 4]])
    uv = np.tile([(0.5, 0), (1, 0.42), (0.5, 0.5), (0, 0.42), (0.5, 1)], (n, 1))
    m.add(v, f, mat, uv, smooth=True, vary=np.tile(rng.random(n), 4))


def crown(m, center, size, count, leaf, mat, hollow=0.55, seed=0, flat=0.0):
    """Leaves in the outer part of a lumpy ball."""
    rng = m.rng
    d = rng.normal(0, 1, (count, 3))
    d /= np.linalg.norm(d, axis=1, keepdims=True)
    lump = 1 + 0.22 * np.sin(d[:, 0] * 5 + seed) * np.sin(d[:, 1] * 4 + seed * 2) + 0.15 * np.sin(d[:, 2] * 7 + seed)
    r = rng.uniform(hollow**3, 1, count) ** (1 / 3) * lump
    p = d * r[:, None] * np.asarray(size) + np.asarray(center)
    if flat:
        keep = p[:, 2] > center[2] - size[2] * flat
        p, d = p[keep], d[keep]
    leaves(m, p, d + vec(0, 0, 0.5), leaf, mat)


def branch(m, a, b, r0, r1, bend=0.2, mat="bark", sides=7):
    a, b = np.asarray(a, float), np.asarray(b, float)
    k = np.linalg.norm(b - a) * bend
    mid = (a + b) / 2 + m.rng.normal(0, 1, 3) * k * 0.5
    p = catmull([a, mid, b], 5)
    m.tube(p, np.linspace(r0, r1, len(p)), mat, sides)
    return p


@lru_cache(None)
def citrus(seed=0, height=2.1, fruit=26, dense=1.0):
    """A clipped citrus tree with its fruit, about 2 m tall, standing on the origin."""
    m = Mesh(f"citrus{seed}", seed=seed + 40)
    rng = m.rng
    fork = vec(rng.normal(0, 0.05), rng.normal(0, 0.05), height * 0.36)
    branch(m, (0, 0, -0.1), fork, 0.055, 0.045, 0.15)
    c = vec(0, 0, height * 0.68)
    size = vec(0.62, 0.62, 0.6) * height / 2.1
    for i in range(7):
        a = TAU * i / 7 + rng.uniform(-0.3, 0.3)
        tip = c + vec(math.cos(a) * size[0] * 0.75, math.sin(a) * size[1] * 0.75, rng.uniform(-0.2, 0.55) * size[2])
        p = branch(m, fork, tip, 0.028, 0.008)
        for _ in range(3):
            q = p[rng.integers(4, len(p))]
            branch(m, q, q + rng.normal(0, 0.2, 3) + vec(0, 0, 0.1), 0.007, 0.003, sides=4)
    crown(m, c, size, int(2300 * dense), 0.105, "leaf_citrus", seed=seed)
    for i in range(fruit):
        d = unit(rng.normal(0, 1, 3) - vec(0, 0, 0.35))
        m.ball(c + d * size * rng.uniform(0.86, 1.02), 0.038, "orange", 10, 7)
    return m


@lru_cache(None)
def tree(seed=0, height=6.5, mat="leaf_tree", leaf=0.2, count=9000):
    """A broad garden tree."""
    m = Mesh(f"tree{seed}{mat}", seed=seed + 60)
    rng = m.rng
    fork = vec(rng.normal(0, 0.2), rng.normal(0, 0.2), height * 0.34)
    branch(m, (0, 0, -0.2), fork, height * 0.036, height * 0.026, 0.12, sides=10)
    n = 9
    for i in range(n):
        a = TAU * i / n * 2.4 + rng.uniform(-0.3, 0.3)
        r = height * (0.12 + 0.24 * (i / n) ** 0.5) * (0.5 if i < 2 else 1)
        c = vec(math.cos(a) * r, math.sin(a) * r, height * rng.uniform(0.6, 0.86) - r * 0.25)
        p = branch(m, fork, c, height * 0.016, height * 0.006, 0.25)
        for _ in range(3):
            q = p[rng.integers(3, len(p))]
            branch(m, q, q + rng.normal(0, height * 0.07, 3) + vec(0, 0, height * 0.04), height * 0.005, 0.01, sides=4)
        s = height * rng.uniform(0.15, 0.21)
        crown(m, c, (s, s, s * 0.62), count // n, leaf, mat, 0.35, seed + i, flat=0.5)
    return m


@lru_cache(None)
def shrub(seed=0, size=0.6, mat="leaf_shrub", leaf=0.085, count=1100, flower=None):
    m = Mesh(f"shrub{seed}{mat}{flower}", seed=seed + 80)
    rng = m.rng
    for i in range(4):
        c = vec(rng.uniform(-0.5, 0.5) * size, rng.uniform(-0.35, 0.35) * size, size * rng.uniform(0.35, 0.6))
        crown(m, c, vec(0.55, 0.5, 0.5) * size, count // 4, leaf, mat, 0.3, seed + i)
    if flower:
        d = rng.normal(0, 1, (count // 9, 3))
        d[:, 2] = np.abs(d[:, 2])
        d /= np.linalg.norm(d, axis=1, keepdims=True)
        leaves(m, d * vec(0.85, 0.7, 0.75) * size + vec(0, 0, size * 0.4), d, leaf * 0.7, flower, shape=0.9)
    return m


@lru_cache(None)
def vine(seed=0, length=2.6, width=1.6, mat="leaf_vine", leaf=0.11, strands=16, flower=None):
    """Trailing growth that spills over an edge at the origin. It hangs down on the -Y side."""
    m = Mesh(f"vine{seed}{mat}", seed=seed + 100)
    rng = m.rng
    for i in range(strands):
        x = rng.uniform(-width / 2, width / 2)
        L = length * rng.uniform(0.3, 1.0) * (1 - 0.5 * abs(x / width))
        p = catmull([(x, 0.25, 0.05), (x, -0.08, 0.1), (x + rng.normal(0, 0.1), -0.2, -L * 0.35), (x + rng.normal(0, 0.18), -0.14 + rng.normal(0, 0.05), -L)], 8)
        m.tube(p, np.linspace(0.008, 0.003, len(p)), "bark", 4)
        n = int(L * 42) + 8
        t = rng.random(n) * (len(p) - 1.001)
        k = t.astype(int)
        q = p[k] + (p[k + 1] - p[k]) * (t - k)[:, None] + rng.normal(0, 0.06, (n, 3))
        out = rng.normal(0, 0.5, (n, 3)) + vec(0, -1, 0.3)
        leaves(m, q, out, leaf, mat, droop=0.9, shape=0.75)
        if flower:
            j = rng.random(n) < 0.16
            leaves(m, q[j] + vec(0, -0.05, 0), out[j], leaf * 0.7, flower, shape=0.95)
    crown(m, (0, 0.15, 0.08), (width * 0.55, 0.3, 0.2), 60 * strands // 2, leaf, mat, 0.2, seed)
    return m
