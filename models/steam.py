"""Fittings for the steam network. Local X follows the main, Y points at the wall."""

import math

from kit import rounded_path
from mathutils import Vector


def flange(part, a, b, radius):
    a, b = Vector(a), Vector(b)
    axis = (b - a).normalized()
    side = axis.orthogonal().normalized()
    up = axis.cross(side)
    part.tube([a, b], radius, "steel", 20, caps=False)
    for end, sign in ((a, 1), (b, -1)):
        part.tube([end, end + axis * sign * 0.045], radius + 0.045, "brass", 20, smooth=False)
    for i in range(10):
        t = math.tau * i / 10
        d = (side * math.cos(t) + up * math.sin(t)) * radius
        part.tube([a + d - axis * 0.035, b + d + axis * 0.035], 0.033, "close_steel", 6, smooth=False)


def sleeve(part, a, b, radius, mat="steel"):
    """Two half shells of plate over a crack, riveted along their edges. The pipe lies along X."""
    a, b = Vector(a), Vector(b)
    part.tube([a, b], radius + 0.025, mat, 28, smooth=False)
    count = max(3, round((b - a).length / 0.13))
    for s in (-1, 1):
        part.box((a + b) / 2 + Vector((0, s * (radius + 0.06), 0)), ((b - a).length, 0.12, 0.07), mat)
        for k in range(count):
            at = a.lerp(b, (k + 0.5) / count) + Vector((0, s * (radius + 0.075), 0))
            part.tube([at - Vector((0, 0, 0.06)), at + Vector((0, 0, 0.06))], 0.022, mat, 6)


def valve(part, radius, wall):
    """An isolating valve on a takeoff, with a dial on the supply side."""
    z = radius + 0.43
    part.tube(rounded_path([(0, 0, radius - 0.1), (0, 0, z), (0, wall, z)], 0.25, 5), 0.13, "steel", 12)
    for y in (0.35, 0.86, wall - 0.12):
        part.tube([(0, y, z), (0, y + 0.08, z)], 0.19, "brass", 12, smooth=False)
    part.box((0, wall, z), (0.62, 0.09, 0.62), "steel")
    part.tube([(0, 0.46, z), (0, 0.6, z), (0, 0.77, z)], [0.14, 0.23, 0.14], "brass", 12)
    part.tube([(0, 0.6, z), (0, 0.6, z + 0.45)], 0.047, "steel", 8)
    part.tube([(0, 0.6, z + 0.16), (0, 0.6, z + 0.28)], [0.16, 0.09], "brass", 10)
    part.tube([(0.27 * math.cos(i * math.tau / 16), 0.6 + 0.27 * math.sin(i * math.tau / 16), z + 0.42) for i in range(17)], 0.032, "livery", 5, caps=False)
    for i in range(3):
        a = math.pi * i / 3
        part.beam(*[(s * 0.27 * math.cos(a), 0.6 + s * 0.27 * math.sin(a), z + 0.42) for s in (-1, 1)], 0.035, "livery")
    part.tube([(-0.38, 0, radius - 0.05), (-0.38, 0, z)], 0.034, "brass", 8)
    for y, back, r, mat in ((-0.08, 0.045, 0.175, "brass"), (-0.09, 0.035, 0.145, "cream")):
        part.tube([(-0.38, back, z), (-0.38, y, z)], r, mat, 20)
    for i in range(11):
        a = -0.8 + i * 0.47
        part.beam(*[(-0.38 + k * math.cos(a), -0.094, z + k * math.sin(a)) for k in (0.104, 0.13)], 0.009, "ink")
    part.beam((-0.4, -0.1, z - 0.03), (-0.32, -0.1, z + 0.09), 0.016, "livery")


def bellows(part, r):
    part.tube([(i * 0.055, 0, 0) for i in range(11)], [r + (0.07 if i % 2 else 0.008) for i in range(11)], "steel", 24, caps=False, smooth=False)
    for x in (-0.04, 0.55):
        part.tube([(x, 0, 0), (x + 0.04, 0, 0)], r + 0.08, "brass", 24, smooth=False)
