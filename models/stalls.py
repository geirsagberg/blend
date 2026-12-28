"""Carpenter-built market stalls, patched sagging canvas, trade wares and street clutter.

Shared by `models/places/market_street.py` and `models/city.py`. Front faces -Y, depth runs into +Y, Z is up."""

import math
import random

import displays
from kit import PALETTE, Part, bezier, rounded_path
from mathutils import Vector

TAU = 2 * math.pi

PALETTE |= {
    "stall_wood": "#5e4937",
    "stall_frame": "#443428",
    "stall_pale": "#8c7356",
    "canvas_gold": "#8a5f24",
    "canvas_wine": "#552330",
    "canvas_red": "#682224",
    "canvas_cream": "#a49268",
    "canvas_moss": "#4b5235",
    "canvas_ochre": "#9c712c",
    "canvas_slate": "#3d4d54",
    "citrus_lemon": "#d4b434",
    "greens": "#4c6b2c",
    "greens_pale": "#7c9442",
    "apple": "#9c2f1c",
    "fish_silver": "#8da2ab",
    "ice_bed": "#b6ced6",
    "bread_crust": "#b57b3c",
    "chalk_slate": "#282c30",
    "paper_wrap": "#c2a87c",
    "glass_amber": "#d68c2e",
    "glass_green": "#2e6b54",
    "oak": "#5a3d29",
    "oak_worn": "#8a6a48",
    "timber": "#3b2e26",
    "iron": "#23272b",
    "shingle": "#30373c",
    "pewter": "#6f6a62",
    "amber": "#e8913a",
    "amber_dim": "#b0662a",
    "hearth": "#c8782c",
    "night": "#10181b",
    "stone_dark": "#55544f",
    "shutter": "#5b5248",
    "copper_worn": "#8f5234",
}


# ---------------------------------------------------------------- carpenter structure
def timber_post(part, x, y, z0, z1, thick=0.13, mat="stall_frame"):
    """A timber post seated in an iron shoe so street water stays out of the end grain."""
    part.box((x, y, z0 + 0.05), (thick + 0.09, thick + 0.09, 0.1), "stone_dark")
    part.box((x, y, z0 + 0.17), (thick + 0.04, thick + 0.04, 0.18), "iron")
    h = max(0.2, z1 - z0 - 0.08)
    part.box((x, y, z0 + 0.08 + h / 2), (thick, thick, h), mat)
    part.box((x, y, z1 - 0.05), (thick + 0.035, thick + 0.035, 0.07), "iron")


def knee_brace(part, a, b, thick=0.07, mat="stall_frame"):
    """A diagonal timber brace between post and beam."""
    part.beam(a, b, thick, mat)


def iron_post(part, x, y, top, arm=0.0, thick=1.0):
    """A timber-and-iron front post with a plinth, collar, knee-brace arm and cleat."""
    k = thick
    part.box((x, y, 0.12 * k), (0.26 * k, 0.26 * k, 0.24 * k), "stone_dark")
    part.box((x, y, 0.34 * k), (0.18 * k, 0.18 * k, 0.24 * k), "iron")
    part.box((x, y, (0.42 * k + top) / 2), (0.13 * k, 0.13 * k, max(0.3, top - 0.42 * k)), "stall_frame")
    part.box((x, y, top - 0.12 * k), (0.16 * k, 0.16 * k, 0.14 * k), "iron")
    # Wooden cleat for tying off awning guy-ropes.
    part.box((x, y - 0.085 * k, min(1.35, top * 0.52)), (0.04 * k, 0.05 * k, 0.14 * k), "iron")
    if arm:
        part.tube(
            bezier(
                (x, y, top - 0.65 * k),
                (x, y - arm * 0.18, top - 0.32 * k),
                (x, y - arm * 0.55, top - 0.14),
                (x, y - arm, top - 0.08),
                7,
            ),
            0.03 * k,
            "iron",
            6,
        )


def stool(part, x, y, z=0.0, h=0.49, turn=0.0):
    """A three-legged carpenter's stool for the stallholder."""
    part.at(x, y, z, rz=turn)
    part.tube([(0, 0, h - 0.045), (0, 0, h)], [0.165, 0.17], "oak_worn", 12, smooth=False)
    for i in range(3):
        a = TAU * i / 3 + 0.3
        c, s = math.cos(a), math.sin(a)
        part.beam((c * 0.15, s * 0.15, 0), (c * 0.095, s * 0.095, h - 0.03), 0.036, "stall_frame")
        b = TAU * ((i + 1) % 3) / 3 + 0.3
        part.beam((c * 0.128, s * 0.128, h * 0.36), (math.cos(b) * 0.128, math.sin(b) * 0.128, h * 0.36), 0.024, "stall_wood")
    part.at()


def duckboard(part, x, y, w, d):
    """Slatted wooden floorboard keeping the stallholder's feet out of runoff."""
    for s in (-1, 1):
        part.box((x, y + s * (d * 0.36), 0.02), (w - 0.08, 0.05, 0.04), "stall_frame")
    slats = max(3, round(w / 0.18))
    for i in range(slats):
        sx = x - w / 2 + (i + 0.5) * w / slats
        part.box((sx, y, 0.052), (w / slats - 0.035, d, 0.024), "stall_wood" if i % 3 else "stall_pale")


def framed_panel(part, x0, x1, z0, z1, y, seed=0, horizontal=True, mat="stall_wood", frame="stall_frame"):
    """Boarded timber infill between framing rails, with varied plank relief and occasional pale repair boards."""
    rng = random.Random(seed)
    w, h = x1 - x0, z1 - z0
    if w < 0.08 or h < 0.08:
        return
    cx, cz = (x0 + x1) / 2, (z0 + z1) / 2
    part.box((cx, y, cz), (w, 0.020, h), mat)
    if horizontal:
        n = max(2, round(h / 0.24))
        bh = h / n
        for i in range(n):
            bz = z0 + (i + 0.5) * bh
            bmat = "stall_pale" if rng.random() < 0.16 else (frame if rng.random() < 0.14 else mat)
            off = rng.uniform(-0.003, 0.003)
            part.box((cx, y + off, bz), (w - 0.02, 0.072, bh - 0.014), bmat)
    else:
        n = max(2, round(w / 0.24))
        bw = w / n
        for i in range(n):
            bx = x0 + (i + 0.5) * bw
            bmat = "stall_pale" if rng.random() < 0.18 else (frame if rng.random() < 0.15 else mat)
            off = rng.uniform(-0.003, 0.003)
            part.box((bx, y + off, cz), (bw - 0.015, 0.072, h - 0.02), bmat)


def framed_back(part, w, d, h, seed, door_kind="dutch", vent=True, curtain_mat="canvas_cream"):
    """A carpenter-framed stall back wall with a real entrance, diagonal braces, a warm back vent, hooks and backside life.
    The wall sits at y = d - 0.08; +Y faces the back alley."""
    rng = random.Random(seed)
    y = d - 0.08
    # Stone plinth & timber sill, mid-rail, top plate.
    part.box((0, y, 0.06), (w, 0.16, 0.12), "stone_dark")
    part.box((0, y, 0.15), (w, 0.13, 0.09), "stall_frame")
    part.box((0, y, h - 0.06), (w, 0.14, 0.12), "stall_frame")

    # Doorway placement: off-center so shelves have a long continuous run.
    dw = min(0.95, w * 0.26)
    dh = min(2.05, h - 0.35)
    side = -1 if seed % 2 == 0 else 1
    dx = side * max(0.3, w * 0.26)
    d0, d1 = max(-w / 2 + 0.24, dx - dw / 2), min(w / 2 - 0.24, dx + dw / 2)
    dx, dw = (d0 + d1) / 2, d1 - d0

    # Corner posts and doorway jambs.
    posts = sorted({-w / 2 + 0.07, d0 - 0.05, d1 + 0.05, w / 2 - 0.07})
    for px in posts:
        part.box((px, y, h / 2), (0.11, 0.13, h), "stall_frame")
    # Header above doorway and threshold step.
    part.box((dx, y, dh + 0.05), (dw + 0.18, 0.14, 0.1), "stall_frame")
    part.box((dx, y + 0.02, 0.07), (dw + 0.14, 0.22, 0.14), "oak_worn")

    # Fill the wall bays on either side of the doorway (and transom above it).
    horiz = seed % 3 != 0
    for a, b in [(-w / 2 + 0.12, d0 - 0.1), (d1 + 0.1, w / 2 - 0.12)]:
        if b - a < 0.2:
            continue
        mid_z = min(1.12, h * 0.44)
        part.box(((a + b) / 2, y, mid_z), (b - a, 0.11, 0.08), "stall_frame")
        # External carpenter diagonal brace on the back face so it reads from behind.
        knee_brace(part, (a + 0.05, y + 0.055, 0.18), (b - 0.05, y + 0.055, mid_z - 0.04), 0.055, "stall_frame")
        # Lower panel.
        framed_panel(part, a, b, 0.19, mid_z - 0.04, y, seed + int(a * 11), horizontal=horiz)
        # Upper panel: wide bay gets a warm shuttered vent/window on the back face.
        if vent and (b - a) > 1.15 and h > 2.3:
            vx = (a + b) / 2
            vw = min(1.05, (b - a) * 0.56)
            vz = min(h - 0.62, mid_z + 0.72)
            vh = min(0.72, h - vz - 0.24)
            if vh > 0.35:
                v0, v1, vz0, vz1 = vx - vw / 2, vx + vw / 2, vz - vh / 2, vz + vh / 2
                framed_panel(part, a, v0, mid_z + 0.04, h - 0.12, y, seed + 31, horizontal=horiz)
                framed_panel(part, v1, b, mid_z + 0.04, h - 0.12, y, seed + 37, horizontal=horiz)
                framed_panel(part, v0, v1, mid_z + 0.04, vz0, y, seed + 41, horizontal=horiz)
                framed_panel(part, v0, v1, vz1, h - 0.12, y, seed + 43, horizontal=horiz)
                # Warm glowing window or louvered vent letting interior lamplight into the back alley.
                part.box((vx, y, vz), (vw, 0.03, vh), "amber_dim" if seed % 4 != 1 else "hearth")
                for s in (-1, 1):
                    part.box((vx + s * (vw / 2), y + 0.03, vz), (0.06, 0.12, vh + 0.08), "stall_frame")
                part.box((vx, y + 0.05, vz0 - 0.03), (vw + 0.18, 0.18, 0.06), "oak_worn")
                part.box((vx, y + 0.04, vz1 + 0.03), (vw + 0.16, 0.16, 0.07), "stall_frame")
                # Vertical mullions.
                for k in range(1, 3):
                    part.box((v0 + vw * k / 3, y + 0.03, vz), (0.035, 0.06, vh), "stall_frame")
                # Propped-open wooden shutter leaning outward (+Y) over the back alley.
                part.at(vx, y + 0.06, vz1, rx=0.68)
                part.box((0, 0.02, -vh * 0.45), (vw + 0.06, 0.04, vh * 0.92), "stall_wood")
                part.box((0, 0.045, -vh * 0.45), (vw + 0.06, 0.03, 0.055), "stall_frame")
                part.at()
                part.beam((vx - vw * 0.35, y + 0.06, vz0), (vx - vw * 0.35, y + 0.48, vz0 + 0.24), 0.022, "stall_pale")
            else:
                framed_panel(part, a, b, mid_z + 0.04, h - 0.12, y, seed + 47, horizontal=horiz)
        else:
            framed_panel(part, a, b, mid_z + 0.04, h - 0.12, y, seed + 53, horizontal=horiz)
        # Exterior peg rail on the back face with coiled rope or hanging hook.
        if (b - a) > 0.85:
            rail_x = (a + b) / 2
            part.box((rail_x, y + 0.075, 1.38), (min(0.9, b - a - 0.2), 0.04, 0.07), "stall_pale")
            for k in (-0.28, 0.0, 0.28):
                part.tube([(rail_x + k, y + 0.08, 1.38), (rail_x + k, y + 0.16, 1.41)], 0.014, "iron", 5)
            # Coil of spare rope hanging on one back peg.
            rx = rail_x + (-0.28 if seed % 2 else 0.28)
            for ring_r in (0.11, 0.135):
                ring = [(rx + ring_r * math.cos(TAU * t / 10), y + 0.13 + 0.01 * math.sin(TAU * t / 5), 1.24 + ring_r * math.sin(TAU * t / 10)) for t in range(11)]
                part.tube(ring, 0.016, "rope", 5, caps=False)

    # Transom above doorway.
    if h - dh > 0.26:
        framed_panel(part, d0, d1, dh + 0.1, h - 0.12, y, seed + 61, horizontal=True)

    # The doorway itself: Dutch half-door, ajar plank door, or tied-back canvas curtain.
    if door_kind == "curtain":
        part.tube([(d0 - 0.06, y + 0.05, dh - 0.02), (d1 + 0.06, y + 0.05, dh - 0.02)], 0.018, "iron", 6)
        # Curtain gathered to one side, tied back with rope so the warm interior shows.
        for j in range(6):
            u0, u1 = j / 6, (j + 1) / 6
            z_top, z_bot = dh - 0.04, 0.18
            # Top spans 55% of width, pinched inward at waist, flares slightly at hem.
            x_a = d0 + dw * 0.52 * u0
            x_b = d0 + dw * 0.52 * u1
            waist_a = d0 + dw * (0.08 + 0.16 * u0)
            waist_b = d0 + dw * (0.08 + 0.16 * u1)
            hem_a = d0 + dw * (0.04 + 0.34 * u0)
            hem_b = d0 + dw * (0.04 + 0.34 * u1)
            f_a = 0.03 * math.sin(j * 2.1)
            f_b = 0.03 * math.sin((j + 1) * 2.1)
            zm = (z_top + z_bot) * 0.46
            verts = [
                (x_a, y + 0.04 + f_a, z_top), (x_b, y + 0.04 + f_b, z_top),
                (waist_b, y + 0.05 + f_b, zm), (waist_a, y + 0.05 + f_a, zm),
                (hem_b, y + 0.03 + f_b, z_bot), (hem_a, y + 0.03 + f_a, z_bot),
            ]
            part.add(verts, [(0, 1, 2, 3), (3, 2, 4, 5)], curtain_mat, True)
        # Rope tie-back around the gathered waist.
        part.tube([(d0 - 0.02, y + 0.04, (dh + 0.18) * 0.46), (d0 + dw * 0.28, y + 0.09, (dh + 0.18) * 0.46), (d0 - 0.02, y - 0.02, (dh + 0.18) * 0.46)], 0.015, "rope", 5)
        # Small brass rings along top rod.
        for k in range(4):
            part.box((d0 + dw * 0.14 * k + 0.04, y + 0.05, dh - 0.02), (0.025, 0.04, 0.045), "brass")
    elif door_kind == "dutch":
        # Lower half closed with Z-brace & strap hinges; upper half swung slightly inward/open!
        half_z = 1.05
        framed_panel(part, d0 + 0.02, d1 - 0.02, 0.14, half_z, y, seed + 71, horizontal=False, mat="stall_wood")
        part.box((dx, y + 0.035, half_z), (dw - 0.02, 0.09, 0.055), "oak_worn")
        knee_brace(part, (d0 + 0.07, y + 0.04, 0.22), (d1 - 0.07, y + 0.04, half_z - 0.08), 0.045, "stall_frame")
        for hz in (0.32, half_z - 0.16):
            part.box((d0 + 0.18, y + 0.045, hz), (0.32, 0.02, 0.045), "iron")
        part.box((d1 - 0.1, y + 0.05, half_z - 0.12), (0.04, 0.06, 0.12), "brass")
        # Upper half swung open into the stall (letting light & interior show from behind!).
        part.at(d0 + 0.03, y, half_z + 0.02, rz=-1.05)
        framed_panel(part, 0, dw - 0.06, 0, dh - half_z - 0.04, 0, seed + 73, horizontal=False, mat="stall_wood")
        part.box((0.18, 0.04, (dh - half_z) * 0.72), (0.3, 0.02, 0.045), "iron")
        part.at()
    else:
        # Full plank door slightly ajar inward, with Z-brace, strap hinges & latch.
        part.at(d0 + 0.03, y, 0.14, rz=-0.32)
        framed_panel(part, 0, dw - 0.06, 0, dh - 0.16, 0, seed + 79, horizontal=False, mat="stall_wood")
        part.box(((dw - 0.06) / 2, 0.04, 0.25), (dw - 0.1, 0.035, 0.08), "stall_frame")
        part.box(((dw - 0.06) / 2, 0.04, dh - 0.42), (dw - 0.1, 0.035, 0.08), "stall_frame")
        knee_brace(part, (0.06, 0.04, 0.28), (dw - 0.12, 0.04, dh - 0.45), 0.05, "stall_frame")
        for hz in (0.32, dh - 0.48):
            part.box((0.18, 0.05, hz), (0.34, 0.02, 0.05), "iron")
        part.box((dw - 0.16, 0.06, 0.92), (0.04, 0.07, 0.14), "brass")
        part.at()

    return dx, dw


def framed_side(part, x, y0, y1, h, seed, open_top=False):
    """A carpenter-framed stall side wall (either full boarded or half-height knee wall with braces)."""
    y_mid = (y0 + y1) / 2
    span = y1 - y0
    if span < 0.2:
        return
    top_wall = min(1.05, h * 0.42) if open_top else h - 0.1
    part.box((x, y_mid, 0.05), (0.14, span, 0.1), "stone_dark")
    part.box((x, y_mid, 0.13), (0.11, span, 0.08), "stall_frame")
    part.box((x, y_mid, top_wall), (0.12, span, 0.09), "oak_worn" if open_top else "stall_frame")
    part.box((x, y_mid, (0.17 + top_wall) / 2), (0.020, span - 0.06, max(0.1, top_wall - 0.18)), "stall_wood")
    # Vertical studs and diagonal brace.
    for py in (y0 + 0.05, y1 - 0.05):
        part.box((x, py, h / 2), (0.11, 0.11, h), "stall_frame")
    knee_brace(part, (x, y0 + 0.08, 0.18), (x, y1 - 0.08, min(1.05, top_wall - 0.04)), 0.05, "stall_frame")
    # Upper diagonal knee braces up to the roof plate.
    part.box((x, y_mid, h - 0.06), (0.12, span, 0.11), "stall_frame")
    knee_brace(part, (x, y0 + 0.06, h - 0.65), (x, y0 + 0.65, h - 0.08), 0.055, "stall_frame")
    knee_brace(part, (x, y1 - 0.06, h - 0.65), (x, y1 - 0.65, h - 0.08), 0.055, "stall_frame")
    if not open_top:
        # Horizontal cladding boards on exterior face.
        n = max(4, round((top_wall - 0.18) / 0.26))
        bh = (top_wall - 0.18) / n
        rng = random.Random(seed)
        for i in range(n):
            bz = 0.18 + (i + 0.5) * bh
            bmat = "stall_pale" if rng.random() < 0.14 else "stall_wood"
            part.box((x, y_mid, bz), (0.072, span - 0.1, bh - 0.015), bmat)


FRONTS = ("boards", "panels", "slats", "zinc", "herringbone", "cloth")


def counter_front(part, x0, bay, bays, y, z0, z1, kind, rng):
    """What fills the frame under a counter, bay by bay. Boards get mended, and one bay opens to what is stored below."""
    hatch, mended = rng.randrange(bays), rng.randrange(bays)
    paint = rng.choice(["door_green", "door_blue", "door_red"])
    cloth = rng.choice(["canvas_moss", "canvas_slate"])
    h, mid = z1 - z0, (z0 + z1) / 2
    for b in range(bays):
        left, right = x0 + b * bay + 0.045, x0 + (b + 1) * bay - 0.045
        wide, x = right - left, (left + right) / 2
        if b == hatch:
            # A door on strap hinges, with a turned knob.
            part.box((x, y, mid), (wide - 0.03, 0.03, h - 0.03), paint if kind in ("panels", "zinc") else "stall_pale")
            for z in (z0 + h * 0.2, z1 - h * 0.2):
                part.box((left + wide * 0.22, y - 0.02, z), (wide * 0.4, 0.012, 0.045), "iron")
                part.box((x, y - 0.012, z), (wide - 0.06, 0.02, 0.09), "stall_frame")
            part.tube([(right - 0.09, y - 0.01, mid), (right - 0.09, y - 0.05, mid)], [0.014, 0.024], "brass", 8)
        elif kind == "boards":
            n = max(3, round(wide / 0.16))
            for i in range(n):
                part.box((left + wide * (i + 0.5) / n, y + rng.uniform(-0.006, 0.006), mid), (wide / n - 0.01, 0.03, h), "stall_pale" if b == mended and i == n // 2 else "stall_wood")
        elif kind == "panels":
            part.box((x, y, mid), (wide, 0.025, h), paint)
            for s in (-1, 1):
                part.box((x + s * wide * 0.24, y - 0.014, mid), (wide * 0.38, 0.016, h * 0.74), "oak_worn")
                part.box((x + s * wide * 0.24, y - 0.022, mid), (wide * 0.38 - 0.035, 0.016, h * 0.74 - 0.035), paint)
        elif kind == "slats":
            # Slats with air between them, as on a crate.
            n = max(3, round(h / 0.13))
            for i in range(n):
                part.box((x, y, z0 + h * (i + 0.5) / n), (wide, 0.022, h / n - 0.035), "stall_wood" if b == mended and i % 3 == 1 else "stall_pale")
        elif kind == "zinc":
            # Sheets that are nailed on along their edges.
            part.box((x, y, mid), (wide, 0.012, h), "zinc")
            for i in range(6):
                for z in (z0 + 0.03, z1 - 0.03):
                    part.box((left + 0.04 + (wide - 0.08) * i / 5, y - 0.009, z), (0.014, 0.01, 0.014), "iron")
            if b == mended:
                part.box((x - wide * 0.15, y - 0.009, z0 + h * 0.3), (0.3, 0.01, 0.22), "copper_worn")
        elif kind == "herringbone":
            part.box((x, y + 0.01, mid), (wide, 0.02, h), "stall_wood")
            lean = min(h, wide / 2) * 0.96
            for s in (-1, 1):
                for i in range(6):
                    low = z0 + 0.04 + (h - 0.08) * i / 5
                    rise = min(lean * 0.8, z1 - 0.02 - low)
                    if rise > 0.05:
                        part.beam((x + s * 0.02, y - 0.012, low + rise), (x + s * (0.02 + (wide / 2 - 0.04) * rise / (lean * 0.8)), y - 0.012, low), 0.05, "stall_pale" if (i + b) % 4 == 0 else "stall_wood")
        else:
            # Oilcloth tacked up in folds, short enough to stay out of the wet.
            n = 14
            verts = [(left + wide * i / n, y - 0.03 - 0.012 * j + (0.004 + 0.012 * j) * math.sin(i * 1.7 + b), z1 - (h - 0.08) * j / 3) for j in range(4) for i in range(n + 1)]
            part.add(verts, [(j * (n + 1) + i, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i + 1, (j + 1) * (n + 1) + i) for j in range(3) for i in range(n)], cloth, True)


def carpenter_counter(part, x0, x1, y_front, depth, top_z, seed=0, front="boards"):
    """A joiner-built counter: framed front fascia, recessed toe-kick, planked oak top, worn bullnose edge, corbels and under-shelf."""
    w = x1 - x0
    cx = (x0 + x1) / 2
    y_back = y_front + depth
    # Recessed toe-kick, and a front that no two stalls in a row share.
    part.box((cx, y_front + 0.14, 0.06), (w - 0.08, 0.08, 0.12), "stall_frame")
    part.box((cx, y_front + 0.11, top_z / 2 + 0.02), (w - 0.04, 0.05, top_z - 0.14), "stall_frame")
    bays = max(2, round(w / 1.15))
    counter_front(part, x0, w / bays, bays, y_front + 0.085, 0.19, top_z - 0.18, front, random.Random(seed))
    for i in range(bays + 1):
        px = x0 + w * i / bays
        part.box((px, y_front + 0.07, top_z / 2), (0.09, 0.11, top_z - 0.08), "stall_frame")
    part.box((cx, y_front + 0.07, 0.15), (w, 0.11, 0.08), "stall_frame")
    part.box((cx, y_front + 0.07, top_z - 0.14), (w, 0.11, 0.08), "stall_frame")
    # Wooden corbel brackets supporting the overhanging counter edge.
    for i in range(bays + 1):
        px = x0 + w * i / bays
        knee_brace(part, (px, y_front + 0.07, top_z - 0.34), (px, y_front - 0.07, top_z - 0.08), 0.055, "stall_frame")
    # Side ends of the counter box.
    for sx in (x0 + 0.05, x1 - 0.05):
        part.box((sx, (y_front + y_back) / 2, (top_z - 0.08) / 2), (0.08, depth - 0.06, top_z - 0.08), "stall_wood")
    # Planked oak counter top with individual plank joints + worn rounded front edge.
    planks_n = max(3, round(depth / 0.22))
    pw = depth / planks_n
    for i in range(planks_n):
        py = y_front + (i + 0.5) * pw
        part.box((cx, py, top_z - 0.042), (w + 0.1, pw - 0.01, 0.084), "oak")
    # Elbows wear the front bullnose pale and smooth.
    part.tube([(x0 - 0.05, y_front - 0.025, top_z - 0.042), (x1 + 0.05, y_front - 0.025, top_z - 0.042)], 0.042, "oak_worn", 8)
    # Interior lower storage shelf visible from behind.
    part.box((cx, y_front + depth * 0.56, 0.34), (w - 0.18, depth * 0.72, 0.045), "stall_pale")
    # One or two tucked supply crates under the counter (seen from behind!).
    rng = random.Random(seed)
    crate_box(part, x0 + w * 0.32, y_front + depth * 0.62, 0.365, 0.58, 0.42, 0.32, turn=rng.uniform(-0.12, 0.12))
    if w > 3.6:
        crate_box(part, x0 + w * 0.72, y_front + depth * 0.6, 0.365, 0.52, 0.4, 0.28, turn=rng.uniform(-0.15, 0.15))


def interior_fitout(part, w, d, h, seed, door_x=None, door_w=0.95):
    """Interior shelves on brackets, hanging iron rail, duckboard and wooden stool."""
    rng = random.Random(seed)
    y_back = d - 0.14
    # Duckboard on the floor behind the counter.
    duckboard(part, -0.25 * (1 if (door_x or 0) > 0 else -1), d * 0.56, min(2.4, w * 0.48), 0.78)
    # Wooden vendor stool tucked inside.
    sx = -w * 0.22 if (door_x or 0) > 0 else w * 0.22
    stool(part, sx, d * 0.56, 0, h=0.49, turn=rng.uniform(0, TAU))

    # Slatted timber shelves on triangular brackets along the back wall, clear of the doorway.
    shelf_zs = [1.35, 1.95] if h < 3.6 else [1.65, 2.35, 3.05]
    # Pick the longer uninterrupted wall span beside the doorway.
    spans = []
    if door_x is None:
        spans = [(-w / 2 + 0.22, w / 2 - 0.22)]
    else:
        left = (-w / 2 + 0.22, door_x - door_w / 2 - 0.12)
        right = (door_x + door_w / 2 + 0.12, w / 2 - 0.22)
        spans = [s for s in (left, right) if s[1] - s[0] > 0.75]

    for a, b in spans:
        sw = b - a
        scx = (a + b) / 2
        for sz in shelf_zs:
            if sz > h - 0.45:
                continue
            part.box((scx, y_back - 0.2, sz), (sw, 0.36, 0.04), "stall_pale")
            part.box((scx, y_back - 0.37, sz + 0.025), (sw, 0.025, 0.03), "oak_worn")
            n_br = max(2, round(sw / 1.1) + 1)
            for k in range(n_br):
                bx = a + 0.12 + (sw - 0.24) * k / max(1, n_br - 1)
                knee_brace(part, (bx, y_back - 0.02, sz - 0.24), (bx, y_back - 0.34, sz - 0.02), 0.032, "stall_frame")
        # Hanging iron rail with S-hooks above the top shelf or under the beam.
        hz = min(h - 0.32, shelf_zs[-1] + 0.42)
        part.tube([(a + 0.1, y_back - 0.22, hz), (b - 0.1, y_back - 0.22, hz)], 0.014, "iron", 5)
        for k in range(max(2, round(sw / 0.55))):
            hx = a + 0.25 + (sw - 0.5) * k / max(1, round(sw / 0.55) - 1)
            part.tube([(hx, y_back - 0.22, hz), (hx, y_back - 0.22, hz - 0.11), (hx, y_back - 0.26, hz - 0.14)], 0.008, "iron", 4)


def canvas_awning(part, x0, x1, back, front, drop, mats, seed, scallop=0.0, sag=0.065, stripe=0.42, patch_mat=None):
    """Carpenter roof frame (rafters, eaves purlin, ridge beam) under tensioned sagging canvas with seams, patches, brass eyelets and tie ropes.
    Low triangle count (~600 tris) with clean UVs and smooth catenary drape."""
    rng = random.Random(seed)
    w = x1 - x0
    ribs = max(3, round(w / 1.35))
    # Align grid smoothly to stripes/ribs without excessive subdivisions.
    if len(mats) > 1 or scallop:
        n_stripes = max(4, round(w / stripe))
        sub = 2 if scallop else 1
        nx = n_stripes * sub
        stripe_w = w / n_stripes
    else:
        nx = max(14, min(28, round(w / 0.24)))
        stripe_w = stripe
    ny = 8
    hem = 3
    phase = rng.uniform(0, TAU)

    def spot(x, t):
        u = x / w
        # True catenary sag between rafters, fading to zero right over each rafter and at back/front bars.
        between = math.sin(math.pi * u * ribs) ** 2
        slope_env = math.sin(math.pi * min(1.0, t)) ** 0.75
        droop = sag * 1.45 * between * slope_env + 0.025 * slope_env
        ripple = 0.008 * math.sin(x * 2.7 + t * 5.0 + phase) * slope_env
        return (
            x0 + x,
            back[0] + (front[0] - back[0]) * t,
            back[1] + (front[1] - back[1]) * t - droop + ripple,
        )

    slope_len = math.hypot(front[0] - back[0], front[1] - back[1])
    verts, uvs, faces, colors = [], [], [], []
    for j in range(ny + 1):
        t = j / ny
        for i in range(nx + 1):
            x = w * i / nx
            verts.append(spot(x, t))
            uvs.append((x, t * slope_len))
    for j in range(1, hem + 1):
        t = j / hem
        for i in range(nx + 1):
            x = w * i / nx
            top_v = verts[ny * (nx + 1) + i]
            cut = scallop * abs(math.sin(math.pi * x / stripe_w)) ** 0.65 * t if scallop else 0.015 * math.sin(x * 3.1 + phase) * t
            sway = -0.025 * math.sin(math.pi * t * 0.5) + 0.012 * math.sin(x * 4.5 + phase) * t
            verts.append((x0 + x, front[0] + sway, top_v[2] - (drop - scallop) * t - cut))
            uvs.append((x, slope_len + drop * t))

    cols = nx + 1
    for j in range(ny + hem):
        for i in range(nx):
            a = j * cols + i
            faces.append((a, a + 1, a + cols + 1, a + cols))
            colors.append(mats[int((i + 0.5) / nx * w / stripe_w) % len(mats)])
    part.add(verts, faces, colors, True, uvs)

    # Stitched lap seams running downslope every ~1.25 m, plus stitched hem tape along the eaves crease.
    seams = max(2, round(w / 1.25))
    for k in range(1, seams):
        x = w * k / seams
        mat = mats[int(x / stripe_w) % len(mats)]
        part.tube([Vector(spot(x, j / 6)) + Vector((0, 0, 0.008)) for j in range(7)], 0.01, mat, 3, caps=False)
    part.tube([Vector(spot(w * i / nx, 1.0)) + Vector((0, -0.006, 0.006)) for i in range(0, nx + 1, 2)], 0.011, mats[0], 3, caps=False)

    # Stitched repair patches seated flush on the sagged canvas.
    if patch_mat is None:
        patch_mat = "canvas_cream" if mats[0] not in ("canvas_cream", "canvas_gold") else "canvas_ochre"
    n_patches = 2 if w > 4.2 else 1
    for p in range(n_patches):
        pu = rng.uniform(0.14 + p * 0.36, 0.42 + p * 0.36)
        pv = rng.uniform(0.24, 0.62)
        pw = rng.uniform(0.55, 0.95)
        pl = rng.uniform(0.22, 0.34)
        px0, px1 = max(0.15, pu * w - pw / 2), min(w - 0.15, pu * w + pw / 2)
        pv0, pv1 = max(0.08, pv - pl / 2), min(0.88, pv + pl / 2)
        pverts, puvs = [], []
        for jj in range(3):
            tt = pv0 + (pv1 - pv0) * jj / 2
            for ii in range(3):
                xx = px0 + (px1 - px0) * ii / 2
                pt = Vector(spot(xx, tt)) + Vector((0, 0, 0.012))
                pverts.append(tuple(pt))
                puvs.append((xx, tt * slope_len))
        pfaces = [(jj * 3 + ii, jj * 3 + ii + 1, (jj + 1) * 3 + ii + 1, (jj + 1) * 3 + ii) for jj in range(2) for ii in range(2)]
        part.add(pverts, pfaces, patch_mat, True, puvs)

    # Carpenter roof frame underneath: rear ledger, front eaves bar, rafters with beveled tails, mid purlin.
    part.box(((x0 + x1) / 2, back[0] + 0.02, back[1] - 0.06), (w + 0.06, 0.09, 0.11), "stall_frame")
    part.box(((x0 + x1) / 2, front[0] + 0.08, front[1] - 0.09), (w + 0.1, 0.08, 0.09), "stall_frame")
    mid_y, mid_z = (back[0] + front[0]) / 2, (back[1] + front[1]) / 2 - 0.08
    part.box(((x0 + x1) / 2, mid_y, mid_z), (w - 0.04, 0.06, 0.07), "stall_wood")
    for i in range(ribs + 1):
        rx = x0 + w * i / ribs
        part.beam((rx, back[0] + 0.02, back[1] - 0.06), (rx, front[0] - 0.06, front[1] - 0.11), 0.068, "stall_frame")

    # Brass eyelets and hemp lacing ropes along the front eaves and side hems.
    eyelets = max(5, round(w / 0.65))
    for i in range(eyelets + 1):
        ex = x0 + 0.12 + (w - 0.24) * i / eyelets
        pt = spot(ex - x0, 0.96)
        part.tube([(pt[0], pt[1] - 0.01, pt[2] - 0.01), (pt[0], pt[1] + 0.02, pt[2] + 0.01)], 0.022, "brass", 6)
        # Rope lashing loop from eyelet around the eaves purlin.
        part.tube([(pt[0], pt[1], pt[2]), (pt[0], front[0] + 0.08, front[1] - 0.09), (pt[0] + 0.05, front[0] + 0.08, front[1] - 0.13)], 0.009, "rope", 4)
    # Guy-ropes tied from front corners down to the post cleats.
    for sx in (x0 + 0.1, x1 - 0.1):
        top_c = spot(sx - x0, 0.98)
        part.tube([top_c, (sx, 0.02, min(1.35, front[1] - 0.85))], 0.011, "rope", 4)


def slated_roof(part, w, d, low, high, over=0.35, seed=0):
    """A carpenter-built lean-to slate roof with exposed rafter tails, bargeboards, zinc ridge flashing, gutter and downspout."""
    a, b = (-over, low), (d + 0.18, high)
    # Timber rafters visible under the eaves and sticking out front & back.
    ribs = max(4, round(w / 0.85))
    for i in range(ribs + 1):
        rx = -w / 2 - 0.12 + (w + 0.24) * i / ribs
        part.beam((rx, a[0] - 0.06, a[1] - 0.11), (rx, b[0] + 0.04, b[1] - 0.11), 0.07, "stall_frame")
    # Bargeboards along left and right sloping edges.
    for s in (-1, 1):
        part.beam((s * (w / 2 + 0.22), a[0], a[1] - 0.06), (s * (w / 2 + 0.22), b[0], b[1] - 0.06), 0.12, "stall_frame")
    # Main slate/shingle roof deck.
    part.add(
        [
            (-w / 2 - 0.22, a[0], a[1]), (w / 2 + 0.22, a[0], a[1]), (w / 2 + 0.22, b[0], b[1]), (-w / 2 - 0.22, b[0], b[1]),
            (-w / 2 - 0.22, a[0], a[1] - 0.08), (w / 2 + 0.22, a[0], a[1] - 0.08), (w / 2 + 0.22, b[0], b[1] - 0.08), (-w / 2 - 0.22, b[0], b[1] - 0.08),
        ],
        [(0, 1, 2, 3), (4, 7, 6, 5), (0, 4, 5, 1), (1, 5, 6, 2), (3, 2, 6, 7), (0, 3, 7, 4)],
        "shingle",
    )
    # Standing seams / slate course laps + optional zinc repair patch on top (visible when Pim runs over roofs!).
    for i in range(1, 5):
        t = i / 5
        y, z = a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t
        part.box((0, y, z + 0.015), (w + 0.42, 0.035, 0.025), "iron")
    if seed % 2 == 0:
        # Sheet-zinc roof repair patch.
        t0, t1 = 0.28, 0.62
        y0, z0 = a[0] + (b[0] - a[0]) * t0, a[1] + (b[1] - a[1]) * t0 + 0.02
        y1, z1 = a[0] + (b[0] - a[0]) * t1, a[1] + (b[1] - a[1]) * t1 + 0.02
        px = -w * 0.18 if seed % 4 == 0 else w * 0.2
        part.add([(px - 0.55, y0, z0), (px + 0.55, y0, z0), (px + 0.55, y1, z1), (px - 0.55, y1, z1)], [(0, 1, 2, 3)], "zinc")
    # Zinc ridge flashing at the back edge and half-round eaves gutter at the front.
    part.box((0, b[0], b[1] + 0.03), (w + 0.52, 0.22, 0.08), "zinc")
    part.tube([(-w / 2 - 0.28, a[0] - 0.06, a[1] - 0.06), (w / 2 + 0.28, a[0] - 0.06, a[1] - 0.06)], 0.055, "iron", 7)
    # Downspout running down one corner to the paving.
    ds = (w / 2 + 0.12) * (1 if seed % 2 else -1)
    part.tube(rounded_path([(ds, a[0] - 0.04, a[1] - 0.08), (ds, 0.14, a[1] - 0.45), (ds, 0.14, 0.22), (ds, -0.05, 0.08)], 0.12, 3), 0.038, "iron", 6)


# ---------------------------------------------------------------- crates, barrels and heaps
def crate_box(part, x, y, z, w, d, h, turn=0.0, tilt=0.0, mat="stall_pale", liner=None):
    """A slatted wooden crate with corner posts and base boards. `tilt` tips it toward -Y for display."""
    part.at(x, y, z, rz=turn, rx=tilt)
    rows = max(2, round(h / 0.13))
    sh = h / rows
    for k in range(rows):
        cz = (k + 0.5) * sh
        for s in (-1, 1):
            part.box((0, s * (d / 2 - 0.012), cz), (w, 0.022, sh - 0.022), mat)
            part.box((s * (w / 2 - 0.012), 0, cz), (0.022, d - 0.02, sh - 0.022), mat)
    for sx in (-1, 1):
        for sy in (-1, 1):
            part.box((sx * (w / 2 - 0.028), sy * (d / 2 - 0.028), h / 2), (0.048, 0.048, h + 0.01), "stall_frame")
    part.box((0, 0, 0.02), (w - 0.04, d - 0.04, 0.026), "stall_wood")
    if liner:
        part.box((0, 0, 0.038), (w - 0.08, d - 0.08, 0.014), liner)
    part.at()


def heap_fruit(part, x, y, z, w, d, h, palette, seed, radius=(0.046, 0.068), turn=0.0, tilt=0.0, gap_side=1):
    """Organic multi-layer heap of fruit resting on each other, varied in size, shape, turn and ripeness, with a sold-out gap."""
    rng = random.Random(seed)
    part.at(x, y, z, rz=turn, rx=tilt)
    placed = []
    # Gap center on one corner where customers bought fruit, exposing crate bottom/paper!
    gx, gy = gap_side * w * 0.28, -d * 0.18
    gr = min(w, d) * 0.34
    # Layer 0 (base), Layer 1 (nested in hollows), Layer 2 (peak of heap).
    r_mid = (radius[0] + radius[1]) / 2
    step = r_mid * 1.92
    nx = max(2, int((w - 0.12) / step))
    ny = max(2, int((d - 0.12) / step))
    for i in range(nx):
        for j in range(ny):
            px = (i + 0.5) / nx * (w - 0.12) - (w - 0.12) / 2 + rng.uniform(-0.016, 0.016)
            py = (j + 0.5) / ny * (d - 0.12) - (d - 0.12) / 2 + rng.uniform(-0.016, 0.016)
            if math.hypot(px - gx, py - gy) < gr * 0.72 and rng.random() < 0.75:
                continue
            r = rng.uniform(*radius)
            pz = h - 0.06 + r * 0.75
            placed.append((px, py, pz, r))
    # Upper layers: drop candidate fruit onto existing ones so they truly rest in hollows.
    for layer in (1, 2):
        tries = int(nx * ny * (0.75 if layer == 1 else 0.35))
        for _ in range(tries):
            px = rng.uniform(-(w * 0.38 - layer * 0.05), w * 0.38 - layer * 0.05)
            py = rng.uniform(-(d * 0.36 - layer * 0.04), d * 0.38 - layer * 0.04)
            if math.hypot(px - gx, py - gy) < gr * (0.95 + 0.25 * layer):
                continue
            r = rng.uniform(*radius)
            # Find highest resting z supported by existing items below.
            support = [p for p in placed if math.hypot(p[0] - px, p[1] - py) < (p[3] + r) * 0.92]
            if len(support) < (2 if layer == 1 else 3):
                continue
            pz = max(p[2] + math.sqrt(max(0.0001, (p[3] + r) ** 2 - (p[0] - px) ** 2 - (p[1] - py) ** 2)) * 0.88 for p in support)
            if any(math.hypot(p[0] - px, p[1] - py) < (p[3] + r) * 0.78 and abs(p[2] - pz) < (p[3] + r) * 0.78 for p in placed):
                continue
            placed.append((px, py, pz, r))

    for idx, (px, py, pz, r) in enumerate(placed):
        sx = r * rng.uniform(0.92, 1.12)
        sy = r * rng.uniform(0.92, 1.12)
        sz = r * rng.uniform(0.82, 0.98)
        mat = rng.choice(palette)
        part.blob((px, py, pz), (sx, sy, sz), mat, bumps=0.08, freq=2.2, seed=seed + idx, rings=3, sides=6, smooth=True)
    part.at()


def heap_greens(part, x, y, z, w, d, h, seed, turn=0.0, tilt=0.0):
    """Layered leafy cabbages, greens and tied herb bunches with varied color and a gap."""
    rng = random.Random(seed)
    part.at(x, y, z, rz=turn, rx=tilt)
    mats = ["greens", "greens", "greens_pale", "pine"]
    for i in range(14):
        px = rng.uniform(-w * 0.38, w * 0.38)
        py = rng.uniform(-d * 0.36, d * 0.36)
        if px > w * 0.18 and py < -d * 0.1:
            continue
        r = rng.uniform(0.085, 0.13)
        pz = h - 0.02 + rng.uniform(0, 0.09)
        part.blob((px, py, pz), (r, r * rng.uniform(0.85, 1.15), r * 0.72), rng.choice(mats), bumps=0.45, freq=2.6, seed=seed + i, rings=3, sides=6, smooth=False)
    # Tied leek/herb bunches resting diagonally on one side.
    for k in range(3):
        bx = w * 0.22 + k * 0.045
        by = -d * 0.12 + k * 0.06
        part.tube([(bx - 0.16, by - 0.06, h + 0.03), (bx + 0.12, by + 0.08, h + 0.09)], [0.028, 0.042], "greens_pale" if k % 2 else "greens", 5)
        part.tube([(bx - 0.16, by - 0.06, h + 0.03), (bx - 0.06, by - 0.01, h + 0.05)], 0.029, "cream", 5)
        part.tube([(bx - 0.04, by, h + 0.055), (bx - 0.02, by + 0.01, h + 0.06)], 0.034, "rope", 5)
    part.at()


def barrel(part, x, y, z=0.0, r=0.31, h=0.86, lid=True, tilt_lid=False):
    """A coopered wooden barrel with iron hoops and recessed head."""
    shape = [(0, 0.82), (0.2, 0.95), (0.5, 1.0), (0.8, 0.95), (1, 0.82)]
    part.tube([(x, y, z + t * h) for t, _ in shape], [r * k for _, k in shape], "stall_wood", 14, caps=False)
    for t, k in ((0.06, 0.88), (0.26, 0.985), (0.74, 0.985), (0.94, 0.88)):
        part.tube([(x, y, z + t * h - 0.025), (x, y, z + t * h + 0.025)], r * k + 0.01, "iron", 14, smooth=False, caps=False)
    if lid:
        part.tube([(x, y, z + h - 0.05), (x, y, z + h - 0.03)], r * 0.8, "stall_pale", 12)
    else:
        part.tube([(x, y, z + h - 0.08), (x, y, z + h - 0.06)], r * 0.78, "night", 12)
        if tilt_lid:
            part.at(x + r * 0.18, y - r * 0.12, z + h + 0.02, ry=0.22, rz=0.4)
            part.tube([(0, 0, -0.015), (0, 0, 0.015)], r * 0.78, "stall_pale", 12, smooth=False)
            part.box((0, 0, 0.022), (r * 1.2, 0.05, 0.025), "stall_frame")
            part.at()


# ---------------------------------------------------------------- modular trade ware kits
def ware_citrus():
    """Two steeply angled display crates of solar oranges and lemons, heaped high with varied ripeness and sold-out gaps."""
    part = Part("market_street_ware_citrus")
    # Taller wooden display risers tilt the crates toward the customer (-Y) so the fruit heaps read clearly at eye level.
    part.box((-0.4, 0.18, 0.085), (0.72, 0.08, 0.17), "stall_frame")
    part.box((0.4, 0.16, 0.075), (0.68, 0.08, 0.15), "stall_frame")
    crate_box(part, -0.4, 0.02, 0.03, 0.78, 0.58, 0.18, turn=0.05, tilt=-0.34, mat="stall_pale", liner="paper_wrap")
    heap_fruit(part, -0.4, 0.02, 0.03, 0.78, 0.58, 0.18, ["orange", "orange", "orange", "canvas_gold", "citrus_lemon"], 101, radius=(0.052, 0.072), turn=0.05, tilt=-0.34, gap_side=1)
    crate_box(part, 0.4, 0.04, 0.03, 0.72, 0.56, 0.18, turn=-0.07, tilt=-0.3, mat="stall_wood", liner="paper_wrap")
    heap_fruit(part, 0.4, 0.04, 0.03, 0.72, 0.56, 0.18, ["citrus_lemon", "citrus_lemon", "orange", "canvas_gold", "greens_pale"], 107, radius=(0.048, 0.066), turn=-0.07, tilt=-0.3, gap_side=-1)
    # Loose oranges resting beside the crate on wrapping paper.
    part.box((0.02, -0.27, 0.005), (0.3, 0.22, 0.006), "paper_wrap")
    part.blob((-0.02, -0.26, 0.06), (0.06, 0.056, 0.052), "orange", rings=3, sides=6)
    part.blob((0.09, -0.24, 0.052), (0.052, 0.05, 0.048), "citrus_lemon", rings=3, sides=6)
    return part.build()


def ware_greens():
    """Steeply angled crates of leafy greens, cabbages, tied leeks and mixed red and green apples."""
    part = Part("market_street_ware_greens")
    part.box((-0.38, 0.18, 0.08), (0.76, 0.08, 0.16), "stall_frame")
    part.box((0.4, 0.16, 0.07), (0.66, 0.08, 0.14), "stall_frame")
    crate_box(part, -0.38, 0.03, 0.03, 0.8, 0.58, 0.18, turn=-0.05, tilt=-0.32, mat="stall_wood", liner="paper_wrap")
    heap_greens(part, -0.38, 0.03, 0.03, 0.8, 0.58, 0.18, 211, turn=-0.05, tilt=-0.32)
    crate_box(part, 0.4, 0.02, 0.02, 0.7, 0.56, 0.18, turn=0.07, tilt=-0.28, mat="stall_pale", liner="paper_wrap")
    heap_fruit(part, 0.4, 0.02, 0.02, 0.7, 0.56, 0.18, ["apple", "apple", "canvas_red", "greens_pale", "canvas_gold"], 223, radius=(0.05, 0.068), turn=0.07, tilt=-0.28, gap_side=1)
    return part.build()


def ware_fish():
    """Fish on chipped ice in a galvanized tray, chopping block with cleaver and brine bucket."""
    part = Part("market_street_ware_fish")
    rng = random.Random(307)
    # Tilted zinc-lined ice trough on timber frame.
    part.at(-0.22, 0.02, 0.03, rz=0.04, rx=-0.16)
    part.box((0, 0, 0.03), (1.02, 0.62, 0.06), "stall_wood")
    for s in (-1, 1):
        part.box((0, s * 0.3, 0.09), (1.02, 0.03, 0.12), "stall_frame")
        part.box((s * 0.5, 0, 0.09), (0.03, 0.62, 0.12), "stall_frame")
    part.box((0, 0, 0.07), (0.94, 0.54, 0.05), "zinc")
    # Crushed wet ice bed (irregular low mounds).
    for i in range(9):
        ix = -0.36 + (i % 5) * 0.18 + rng.uniform(-0.04, 0.04)
        iy = -0.14 + (i // 5) * 0.24 + rng.uniform(-0.05, 0.05)
        part.blob((ix, iy, 0.105), (rng.uniform(0.14, 0.21), rng.uniform(0.11, 0.17), rng.uniform(0.035, 0.055)), "ice_bed", bumps=0.35, freq=3.2, seed=310 + i, rings=3, sides=6, smooth=False)
    # Sculpted silver fish resting on the ice, varied lengths & angles, gap on right where one sold.
    fish_spots = [
        (-0.34, -0.06, 0.36, 0.25), (-0.22, 0.04, 0.42, 0.12), (-0.11, -0.09, 0.34, 0.42),
        (0.02, 0.06, 0.44, -0.18), (0.14, -0.05, 0.32, 0.28), (-0.36, 0.14, 0.3, -0.22),
        (-0.04, 0.15, 0.38, 0.08), (0.34, 0.09, 0.31, -0.35), (0.37, -0.12, 0.27, 0.52),
    ]
    for k, (fx, fy, fl, fang) in enumerate(fish_spots):
        part.at(-0.22, 0.02, 0.03, rz=0.04, rx=-0.16)
        c, s = math.cos(fang), math.sin(fang)
        p = lambda d_along, d_side, dz: (fx + c * d_along - s * d_side, fy + s * d_along + c * d_side, 0.142 + dz)
        pts = [p(-fl * 0.48, 0, 0), p(-fl * 0.25, 0.012, 0.006), p(0, 0.018, 0.008), p(fl * 0.28, 0.004, 0.004), p(fl * 0.46, -0.01, 0)]
        rads = [0.012, 0.042, 0.046, 0.024, 0.008]
        part.tube(pts, rads, "fish_silver" if k % 3 else "pewter", 6)
        # Forked tail fin.
        tail = p(fl * 0.45, -0.01, 0)
        part.add([tail, p(fl * 0.58, -0.05, 0.012), p(fl * 0.55, 0.035, 0.012)], [(0, 1, 2)], "pewter")
    part.at()
    # Heavy chopping block with iron cleaver beside the ice tray.
    part.tube([(0.5, 0.02, 0), (0.5, 0.02, 0.13)], 0.18, "stall_pale", 10, smooth=False)
    part.tube([(0.5, 0.02, 0.04), (0.5, 0.02, 0.065)], 0.184, "iron", 10, smooth=False, caps=False)
    part.at(0.52, -0.02, 0.15, rz=-0.45, ry=0.35)
    part.box((0, 0, 0.02), (0.19, 0.09, 0.012), "pewter")
    part.box((-0.14, 0.025, 0.02), (0.11, 0.032, 0.026), "stall_frame")
    part.at()
    return part.build()


def ware_bread():
    """Crusty scored boules, diagonal baguettes in a slatted basket, wooden peel and sliced loaf on butcher paper."""
    part = Part("market_street_ware_bread")
    rng = random.Random(409)
    # Tilted wooden bread tray with crusty round boules (and a gap where two sold).
    crate_box(part, -0.34, 0.04, 0.02, 0.78, 0.56, 0.12, turn=0.05, tilt=-0.16, mat="stall_pale", liner="paper_wrap")
    part.at(-0.34, 0.04, 0.02, rz=0.05, rx=-0.16)
    loaves = [(-0.22, -0.1, 0.12), (0.04, -0.12, 0.115), (-0.2, 0.13, 0.125), (0.06, 0.12, 0.11), (0.26, 0.11, 0.115), (-0.08, 0.01, 0.105)]
    for k, (lx, ly, r) in enumerate(loaves):
        z_off = 0.115 if k == 5 else 0.055
        part.blob((lx, ly, z_off), (r * 1.12, r * 0.95, r * 0.62), "bread_crust" if k % 3 else "canvas_gold", bumps=0.14, freq=2.4, seed=420 + k, rings=3, sides=7)
        # Scored flour slash across top of boule.
        part.box((lx, ly, z_off + r * 0.55), (r * 1.1, 0.022, 0.016), "cream")
    part.at()
    # Upright slatted basket of long baguettes/batards leaning diagonally.
    crate_box(part, 0.34, 0.06, 0.0, 0.42, 0.36, 0.28, turn=-0.14, mat="stall_wood")
    for k in range(5):
        bx = 0.24 + (k % 3) * 0.095 + rng.uniform(-0.02, 0.02)
        by = -0.02 + (k // 3) * 0.12
        lean = rng.uniform(-0.14, 0.14)
        part.tube([(bx, by, 0.05), (bx + lean, by - 0.06, 0.52 + rng.uniform(-0.06, 0.08))], [0.036, 0.042], "bread_crust" if k % 2 else "oak_worn", 6)
    # Wrapping paper and a half-sliced loaf in front.
    part.box((0.28, -0.24, 0.006), (0.34, 0.24, 0.008), "paper_wrap")
    part.blob((0.22, -0.23, 0.048), (0.11, 0.075, 0.055), "bread_crust", rings=3, sides=6)
    part.box((0.35, -0.23, 0.042), (0.022, 0.11, 0.075), "cream")
    return part.build()


def ware_glass():
    """Solar amber glass shades, hand-blown green and clear carboys, brass oil lamps and one lit test lamp."""
    part = Part("market_street_ware_glass")
    # Two-tier wooden display riser.
    part.box((0, 0.16, 0.07), (1.28, 0.28, 0.14), "stall_pale")
    part.box((0, -0.12, 0.025), (1.32, 0.32, 0.05), "stall_wood")
    # Back row: tall glass bottles, carboys and amber solar lamp shades (with gaps).
    back_items = [
        (-0.5, "glass_green", [0.075, 0.085, 0.078, 0.026, 0.03], 0.34),
        (-0.28, "glass_amber", [0.095, 0.115, 0.085, 0.045, 0.05], 0.28),
        (0.04, "crystal", [0.065, 0.07, 0.055, 0.022, 0.026], 0.31),
        (0.24, "glass_green", [0.09, 0.105, 0.09, 0.03, 0.034], 0.36),
        (0.48, "glass_amber", [0.11, 0.13, 0.095, 0.05, 0.055], 0.25),
    ]
    for ix, mat, rads, tall in back_items:
        part.tube([(ix, 0.16, 0.14 + tall * k / (len(rads) - 1)) for k in range(len(rads))], rads, mat, 8)
    # Front row: brass oil lamps with chimneys + one warm lit test-lamp!
    for ix, lit in ((-0.46, False), (-0.16, True), (0.34, False)):
        part.tube([(ix, -0.11, 0.05), (ix, -0.11, 0.08), (ix, -0.11, 0.14), (ix, -0.11, 0.17)], [0.072, 0.085, 0.07, 0.036], "brass", 8, smooth=False)
        part.tube([(ix, -0.11, 0.17), (ix, -0.11, 0.23), (ix, -0.11, 0.34)], [0.038, 0.058, 0.034], "amber" if lit else "crystal", 8, caps=False)
        if lit:
            # Fluted amber shade over the lit lamp.
            part.tube([(ix, -0.11, 0.22), (ix, -0.11, 0.31)], [0.125, 0.06], "glass_amber", 10, caps=False)
    # Spare glass chimney lying on its side in wrapping paper.
    part.box((0.1, -0.14, 0.054), (0.24, 0.22, 0.008), "paper_wrap")
    part.tube([(0.02, -0.14, 0.095), (0.18, -0.14, 0.095)], [0.038, 0.048], "crystal", 7, caps=False)
    return part.build()


def ware_fittings():
    """Steam-city hardware: divided parts box of bolts/nuts, pipe elbows, red valve handwheels, hanging gaskets and oil cans."""
    part = Part("market_street_ware_fittings")
    rng = random.Random(521)
    # Divided wooden hardware bin with bolts, nuts and brass fittings.
    crate_box(part, -0.36, -0.02, 0.0, 0.68, 0.5, 0.11, turn=0.05, mat="stall_wood")
    part.box((-0.36, -0.02, 0.06), (0.022, 0.46, 0.1), "stall_frame")
    part.box((-0.36, -0.02, 0.06), (0.64, 0.022, 0.1), "stall_frame")
    for sx, sy, mat in ((-0.16, -0.11, "iron"), (0.16, -0.11, "brass"), (-0.16, 0.11, "zinc"), (0.16, 0.11, "copper_worn")):
        for _ in range(7):
            bx = -0.36 + sx + rng.uniform(-0.11, 0.11)
            by = -0.02 + sy + rng.uniform(-0.07, 0.07)
            part.box((bx, by, 0.06 + rng.uniform(0, 0.045)), (0.045, 0.032, 0.028), mat)
    # Brass and cast-iron pipe elbows & T-joint sitting in the middle.
    part.tube(rounded_path([(0.08, -0.15, 0.045), (0.2, -0.15, 0.045), (0.2, -0.02, 0.045)], 0.06, 4), 0.038, "brass", 7)
    part.tube([(0.06, 0.14, 0.045), (0.28, 0.14, 0.045)], 0.042, "iron", 7)
    part.tube([(0.17, 0.14, 0.045), (0.17, 0.14, 0.16)], 0.038, "iron", 7)
    part.tube([(0.17, 0.14, 0.14), (0.17, 0.14, 0.17)], 0.058, "brass", 7, smooth=False)
    # Two red spoked valve handwheels propped up!
    for vx, vy, r, tilt in ((0.44, 0.08, 0.125, -0.35), (0.52, -0.14, 0.095, -0.25)):
        part.at(vx, vy, r + 0.01, rx=math.pi / 2 + tilt, rz=0.25)
        ring = [(r * math.cos(TAU * i / 10), r * math.sin(TAU * i / 10), 0) for i in range(11)]
        part.tube(ring, 0.016, "canvas_red", 5, caps=False)
        for i in range(4):
            a = TAU * i / 4
            part.beam((0, 0, 0), (r * math.cos(a), r * math.sin(a), 0), 0.016, "iron")
        part.tube([(0, 0, -0.03), (0, 0, 0.03)], 0.026, "brass", 6)
        part.at()
    # Peg stand with stacked copper & rubber gaskets + long-spout brass oil can.
    part.box((0.28, 0.24, 0.018), (0.36, 0.18, 0.036), "stall_frame")
    for gx, gmat in ((0.18, "copper_worn"), (0.36, "ink")):
        part.tube([(gx, 0.24, 0.03), (gx, 0.24, 0.28)], 0.012, "stall_pale", 5)
        for k in range(4):
            gz = 0.055 + k * 0.035
            part.tube([(gx, 0.24, gz), (gx, 0.24, gz + 0.016)], 0.052 - k * 0.004, gmat, 8, smooth=False)
    part.tube([(0.05, -0.24, 0), (0.05, -0.24, 0.09), (0.05, -0.24, 0.12)], [0.052, 0.048, 0.018], "brass", 8, smooth=False)
    part.tube([(0.05, -0.24, 0.11), (0.14, -0.27, 0.23)], [0.014, 0.005], "brass", 5)
    return part.build()


def ware_rope():
    """Heavy coils of hemp rope, twine spools, pulley blocks and forged iron hooks on a timber rail."""
    part = Part("market_street_ware_rope")
    # Stacked flat hemp rope coils.
    for cx, cy, layers, r in ((-0.38, 0.02, 4, 0.17), (-0.02, -0.08, 3, 0.14)):
        for k in range(layers):
            z = 0.026 + k * 0.046
            ring = [(cx + (r - 0.008 * k) * math.cos(TAU * i / 12), cy + (r - 0.008 * k) * math.sin(TAU * i / 12), z) for i in range(13)]
            part.tube(ring, 0.025, "rope", 5, caps=False)
    # Upright wooden A-frame crossbar with hanging forged iron hooks & pulley block.
    for sx in (0.18, 0.62):
        part.beam((sx, -0.14, 0), (sx, 0.02, 0.56), 0.038, "stall_frame")
        part.beam((sx, 0.18, 0), (sx, 0.02, 0.56), 0.038, "stall_frame")
    part.tube([(0.12, 0.02, 0.54), (0.68, 0.02, 0.54)], 0.02, "iron", 6)
    for hx in (0.28, 0.41, 0.53):
        hook = bezier((hx, 0.02, 0.52), (hx, 0.02, 0.38), (hx + 0.06, -0.02, 0.28), (hx - 0.03, -0.04, 0.34), 6)
        part.tube(hook, 0.012, "iron", 5)
    # Brass-sheaved pulley block resting in front.
    part.box((0.36, -0.18, 0.042), (0.13, 0.09, 0.084), "stall_wood")
    part.tube([(0.36, -0.23, 0.042), (0.36, -0.13, 0.042)], 0.048, "brass", 8, smooth=False)
    # Spools of pale line.
    for sx, sy in ((-0.36, -0.22), (-0.22, -0.24)):
        part.tube([(sx, sy, 0), (sx, sy, 0.11)], 0.042, "canvas_cream", 7)
        for sz in (0.008, 0.105):
            part.tube([(sx, sy, sz - 0.008), (sx, sy, sz + 0.008)], 0.056, "stall_pale", 7, smooth=False)
    return part.build()


def ware_tea():
    """Brass samovar tea urn, simmering broth pot on glowing brazier, stacked ceramic bowls and spice tins."""
    part = Part("market_street_ware_tea")
    # Glowing charcoal brazier + pewter broth pot.
    part.tube([(-0.34, 0.02, 0), (-0.34, 0.02, 0.09)], [0.22, 0.2], "iron", 12, smooth=False)
    part.tube([(-0.34, 0.02, 0.03), (-0.34, 0.02, 0.075)], 0.19, "amber", 10, caps=False)
    part.tube([(-0.34, 0.02, 0.09), (-0.34, 0.02, 0.32), (-0.34, 0.02, 0.34)], [0.19, 0.2, 0.215], "pewter", 14, caps=False)
    part.tube([(-0.34, 0.02, 0.29), (-0.34, 0.02, 0.3)], 0.19, "canvas_gold", 12)
    # Brass tea urn / samovar beside it.
    part.tube([(0.16, 0.08, 0), (0.16, 0.08, 0.06), (0.16, 0.08, 0.24), (0.16, 0.08, 0.36), (0.16, 0.08, 0.44)], [0.1, 0.06, 0.13, 0.11, 0.05], "brass", 12)
    part.tube([(0.16, -0.04, 0.16), (0.16, -0.14, 0.15), (0.16, -0.15, 0.11)], 0.014, "brass", 5)
    # Stacked bowls & handleless glazed tea cups.
    for bx, by, n, mat in ((0.46, -0.1, 3, "ceramic"), (0.58, 0.08, 2, "glaze"), (-0.02, -0.18, 2, "ceramic")):
        for k in range(n):
            z = k * 0.032
            part.tube([(bx, by, z), (bx, by, z + 0.065)], [0.042, 0.072], mat, 10)
    # Spice tins and wooden chopping board with greens.
    for k, mat in enumerate(("copper_worn", "canvas_red", "brass")):
        part.tube([(0.36 + k * 0.11, 0.22, 0), (0.36 + k * 0.11, 0.22, 0.14 + (k % 2) * 0.04)], 0.045, mat, 8)
    part.box((-0.02, 0.14, 0.014), (0.28, 0.2, 0.028), "stall_pale")
    part.blob((-0.02, 0.14, 0.042), (0.09, 0.06, 0.026), "greens", bumps=0.4, freq=3, seed=601, rings=3, sides=5, smooth=False)
    return part.build()


def ware_tools():
    """Workbench vise clamped to the counter lip, hammers, wrenches, hand saw and patched copper kettles."""
    part = Part("market_street_ware_tools")
    # Heavy iron bench vise clamped to the front edge (-Y).
    part.box((-0.44, -0.26, 0.08), (0.16, 0.18, 0.16), "iron")
    part.box((-0.44, -0.38, 0.11), (0.16, 0.06, 0.12), "iron")
    part.tube([(-0.44, -0.42, 0.08), (-0.44, -0.5, 0.08)], 0.018, "pewter", 6)
    part.tube([(-0.56, -0.49, 0.08), (-0.32, -0.49, 0.08)], 0.01, "pewter", 5)
    # Patched copper kettle and tin watering can awaiting pickup.
    part.tube([(0.04, 0.08, 0), (0.04, 0.08, 0.12), (0.04, 0.08, 0.2), (0.04, 0.08, 0.23)], [0.12, 0.135, 0.08, 0.05], "copper_worn", 10)
    part.tube([(0.15, 0.08, 0.09), (0.25, 0.04, 0.21)], [0.022, 0.012], "copper_worn", 6)
    part.tube([(0.44, 0.06, 0), (0.44, 0.06, 0.22)], [0.1, 0.095], "zinc", 10)
    part.tube([(0.53, 0.06, 0.06), (0.66, -0.02, 0.22)], [0.02, 0.012], "zinc", 5)
    part.tube([(0.66, -0.02, 0.22), (0.7, -0.04, 0.25)], [0.014, 0.042], "brass", 7)
    # Scattered hammers, wrench, hand saw and oily rag.
    part.at(-0.18, -0.14, 0.02, rz=0.4)
    part.box((0, 0, 0), (0.3, 0.028, 0.022), "stall_pale")
    part.box((0.12, 0, 0.01), (0.042, 0.11, 0.04), "iron")
    part.at()
    part.at(0.18, -0.18, 0.015, rz=-0.3)
    part.box((0, 0, 0), (0.26, 0.032, 0.014), "pewter")
    part.box((0.14, 0, 0), (0.055, 0.065, 0.018), "pewter")
    part.at()
    # Hand saw lying angled across the back.
    part.at(-0.28, 0.18, 0.012, rz=-0.2)
    part.box((0.14, 0, 0), (0.42, 0.11, 0.008), "pewter")
    part.box((-0.1, 0.01, 0.014), (0.12, 0.11, 0.026), "stall_frame")
    part.at()
    part.blob((0.32, -0.14, 0.025), (0.11, 0.09, 0.024), "canvas_slate", bumps=0.35, freq=3, seed=709, rings=3, sides=6)
    return part.build()


def ware_cloth():
    """Stepped rack of rolled dyed cloth bolts, one vibrant bolt draped over the counter lip, yardstick and shears."""
    part = Part("market_street_ware_cloth")
    # Slanted wooden rack frame holding rolled fabric bolts.
    for sx in (-0.54, 0.14):
        part.box((sx, 0.06, 0.14), (0.045, 0.44, 0.28), "stall_frame")
    bolts = [
        (0.08, -0.06, 0.075, "canvas_red"),
        (0.16, 0.07, 0.082, "canvas_gold"),
        (0.25, 0.2, 0.072, "teal_cloth"),
        (0.24, -0.05, 0.068, "canvas_cream"),
        (0.34, 0.09, 0.062, "indigo"),
    ]
    for bz, by, r, mat in bolts:
        part.tube([(-0.52, by, bz), (0.12, by, bz)], r, mat, 9)
        part.tube([(-0.57, by, bz), (0.17, by, bz)], 0.016, "stall_pale", 6)
    # Upright standing bolts on the right side.
    for bx, by, h, r, mat in ((0.38, 0.14, 0.52, 0.072, "purple"), (0.52, 0.06, 0.44, 0.065, "canvas_ochre")):
        part.tube([(bx, by, 0), (bx, by, h)], r, mat, 9)
        part.tube([(bx, by, 0), (bx, by, h + 0.05)], 0.016, "stall_pale", 6)
    # Draped cloth swatch cascading over the front counter edge!
    drape = [
        (0.18, 0.02, 0.012), (0.56, 0.02, 0.012),
        (0.56, -0.32, 0.012), (0.18, -0.32, 0.012),
        (0.54, -0.36, -0.28), (0.2, -0.36, -0.28),
    ]
    part.add(drape, [(0, 1, 2, 3), (3, 2, 4, 5)], "canvas_red", True)
    # Wooden yardstick & thread spools.
    part.at(-0.18, -0.24, 0.012, rz=0.14)
    part.box((0, 0, 0), (0.78, 0.036, 0.012), "stall_pale")
    part.at()
    for k, mat in enumerate(("coral", "canvas_gold", "teal_cloth")):
        part.tube([(0.24 + k * 0.08, -0.22, 0.015), (0.24 + k * 0.08, -0.22, 0.075)], 0.024, mat, 6)
    return part.build()


# ---------------------------------------------------------------- merchant tools & shelf stock
def ware_spread(trade, more=False):
    """`more` is a second, narrower lot for the far end of a long counter."""
    part = Part(f"market_street_spread_{trade}{'_more' if more else ''}")
    displays.spread(part, trade, 0.6 if more else 0.74, seed="more" if more else "")
    return part.build()


def ware_scale():
    """Brass balance scale, framed chalk price slate with chalk lines, and wrapping-paper roll."""
    part = Part("market_street_ware_scale")
    # Brass counter balance scale (slightly tilted as if in use).
    part.tube([(-0.22, -0.02, 0), (-0.22, -0.02, 0.04)], [0.09, 0.07], "iron", 8, smooth=False)
    part.tube([(-0.22, -0.02, 0.04), (-0.22, -0.02, 0.42)], [0.016, 0.012], "brass", 6)
    part.at(-0.22, -0.02, 0.41, ry=0.12)
    part.tube([(-0.18, 0, 0), (0.18, 0, 0)], 0.01, "brass", 6)
    for s in (-1, 1):
        for dy in (-0.05, 0.05):
            part.beam((s * 0.17, 0, 0), (s * 0.17, dy, -0.2), 0.006, "iron")
        part.tube([(s * 0.17, 0, -0.215), (s * 0.17, 0, -0.19)], [0.055, 0.082], "brass", 8, smooth=False)
    part.at()
    # Brass weight sitting beside the scale.
    part.tube([(-0.08, -0.14, 0), (-0.08, -0.14, 0.045)], [0.024, 0.02], "brass", 6, smooth=False)
    # Framed chalk price slate propped at an angle facing -Y.
    part.at(0.12, -0.08, 0.15, rz=-0.16, rx=0.28)
    part.box((0, 0, 0), (0.34, 0.022, 0.26), "stall_pale")
    part.box((0, -0.008, 0), (0.28, 0.016, 0.2), "chalk_slate")
    # Chalk price lines and numerals (thin cream strips on the slate face).
    for lz, lw, lx in ((0.055, 0.18, -0.02), (0.01, 0.21, 0.0), (-0.035, 0.15, -0.03), (-0.072, 0.11, 0.04)):
        part.box((lx, -0.018, lz), (lw, 0.004, 0.012), "cream")
    part.at()
    # Roll of brown wrapping paper on an iron spindle!
    part.box((0.46, 0.08, 0.015), (0.4, 0.16, 0.03), "stall_frame")
    for sx in (0.28, 0.64):
        part.box((sx, 0.08, 0.095), (0.025, 0.04, 0.15), "iron")
    part.tube([(0.29, 0.08, 0.11), (0.63, 0.08, 0.11)], 0.068, "paper_wrap", 9)
    part.box((0.46, -0.02, 0.055), (0.31, 0.11, 0.006), "paper_wrap")
    return part.build()


def ware_cashbox():
    """Painted iron cash box with brass clasp, open ledger, tall price board and enamel mug."""
    part = Part("market_street_ware_cashbox")
    # Painted iron cash box (lid slightly ajar).
    part.at(-0.22, 0.04, 0, rz=0.18)
    part.box((0, 0, 0.065), (0.28, 0.19, 0.13), "girder")
    part.at(0, 0.09, 0.13, rx=-0.22)
    part.box((0, -0.095, 0.012), (0.29, 0.2, 0.024), "girder")
    part.box((0, -0.19, 0.0), (0.05, 0.02, 0.035), "brass")
    part.at()
    part.at()
    # Open ledger & paper sheet.
    part.at(0.1, -0.04, 0.01, rz=-0.12)
    part.box((0, 0, 0), (0.28, 0.2, 0.018), "stall_frame")
    part.box((-0.065, 0, 0.012), (0.12, 0.18, 0.012), "paper_wrap")
    part.box((0.065, 0, 0.012), (0.12, 0.18, 0.012), "cream")
    part.at()
    # Tall chalk price board standing beside it.
    part.at(0.38, 0.06, 0.2, rz=-0.28, rx=0.22)
    part.box((0, 0, 0), (0.28, 0.024, 0.38), "stall_wood")
    part.box((0, -0.009, 0), (0.22, 0.016, 0.32), "chalk_slate")
    for lz, lw in ((0.1, 0.15), (0.04, 0.17), (-0.02, 0.12), (-0.08, 0.16)):
        part.box((0, -0.019, lz), (lw, 0.004, 0.014), "cream")
    part.at()
    # Glazed mug left half-full.
    part.tube([(-0.44, -0.12, 0), (-0.44, -0.12, 0.1)], 0.044, "glaze", 8)
    return part.build()


def ware_apron():
    """A heavy canvas work apron hanging from an iron hook on a post or rail. Origin is the hook."""
    part = Part("market_street_ware_apron")
    # Hook & neck strap.
    part.tube([(0, 0, 0), (0, -0.05, -0.02), (0, -0.06, 0.02)], 0.009, "iron", 5)
    part.tube([(0, -0.04, -0.01), (-0.07, -0.04, -0.18), (0.07, -0.04, -0.18), (0, -0.04, -0.01)], 0.008, "rope", 4)
    # Softly folded canvas bib & skirt.
    rows = [
        (-0.18, 0.12, -0.04),
        (-0.38, 0.19, -0.05),
        (-0.66, 0.23, -0.04),
        (-0.92, 0.25, -0.02),
    ]
    verts, faces = [], []
    cols = 5
    for r_i, (z, half_w, y_base) in enumerate(rows):
        for c_i in range(cols):
            u = c_i / (cols - 1) - 0.5
            fold = 0.022 * math.sin(u * 11 + r_i * 0.7) * (0.3 + 0.7 * r_i / 3)
            verts.append((u * 2 * half_w, y_base + fold, z))
    for r_i in range(len(rows) - 1):
        for c_i in range(cols - 1):
            a = r_i * cols + c_i
            faces.append((a, a + 1, a + cols + 1, a + cols))
    part.add(verts, faces, "canvas_slate", True)
    # Front waist pocket and tie-strings.
    part.box((0, -0.062, -0.52), (0.24, 0.015, 0.15), "canvas_ochre")
    for s in (-1, 1):
        part.tube([(s * 0.18, -0.05, -0.4), (s * 0.22, -0.03, -0.62)], 0.008, "rope", 4)
    return part.build()


def ware_shelf_food():
    """Irregular back-shelf stock for food stalls: stoneware crocks, glass jars, folded sacks, wooden boxes and gaps."""
    part = Part("market_street_ware_shelf_food")
    rng = random.Random(811)
    # Two shelf levels (z = 0 and z = 0.6), 1.8 m wide.
    for z in (0.0, 0.6):
        x = -0.82
        while x < 0.78:
            if rng.random() < 0.22:
                x += rng.uniform(0.18, 0.34)
                continue
            kind = rng.choice(["crock", "jar", "box", "sack", "stack"])
            if kind == "crock":
                r, h = rng.uniform(0.08, 0.12), rng.uniform(0.22, 0.34)
                part.tube([(x, 0, z), (x, 0, z + h * 0.6), (x, 0, z + h)], [r * 0.85, r, r * 0.62], rng.choice(["coral", "glaze", "ceramic", "canvas_cream"]), 8)
                x += r * 2 + 0.08
            elif kind == "jar":
                r, h = rng.uniform(0.055, 0.08), rng.uniform(0.18, 0.28)
                part.tube([(x, rng.uniform(-0.04, 0.04), z), (x, 0, z + h * 0.72), (x, 0, z + h)], [r, r, r * 0.55], rng.choice(["glass_green", "glass_amber", "crystal"]), 7)
                x += r * 2 + 0.06
            elif kind == "box":
                bw = rng.uniform(0.24, 0.36)
                part.box((x + bw / 2 - 0.06, 0, z + 0.1), (bw, 0.24, 0.2), rng.choice(["stall_pale", "stall_wood"]))
                x += bw + 0.06
            elif kind == "sack":
                part.blob((x + 0.06, 0, z + 0.13), (0.14, 0.12, 0.14), rng.choice(["canvas_cream", "paper_wrap"]), bumps=0.22, freq=2.5, seed=int(x * 30 + z * 10), rings=3, sides=6)
                x += 0.32
            else:
                for k in range(3):
                    part.tube([(x, 0, z + k * 0.032), (x, 0, z + k * 0.032 + 0.028)], [0.06, 0.095], "ceramic", 8)
                x += 0.24
    return part.build()


def ware_shelf_steam():
    """Irregular back-shelf stock for steam/hardware stalls: parts bins, oil tins, coiled rope, spare lanterns and fittings."""
    part = Part("market_street_ware_shelf_steam")
    rng = random.Random(823)
    for z in (0.0, 0.6):
        x = -0.82
        while x < 0.78:
            if rng.random() < 0.22:
                x += rng.uniform(0.2, 0.34)
                continue
            kind = rng.choice(["bin", "tin", "coil", "lantern", "pipe"])
            if kind == "bin":
                bw = rng.uniform(0.24, 0.36)
                part.box((x + bw / 2 - 0.06, 0, z + 0.09), (bw, 0.26, 0.18), "stall_wood")
                part.box((x + bw / 2 - 0.06, -0.135, z + 0.11), (0.1, 0.01, 0.06), "paper_wrap")
                x += bw + 0.07
            elif kind == "tin":
                part.box((x + 0.04, 0, z + 0.13), (0.14, 0.12, 0.26), rng.choice(["zinc", "copper_worn", "canvas_red", "brass"]))
                part.tube([(x + 0.04, 0, z + 0.26), (x + 0.04, 0, z + 0.3)], 0.022, "brass", 6)
                x += 0.22
            elif kind == "coil":
                for k in range(2):
                    ring = [(x + 0.08 + 0.12 * math.cos(TAU * i / 10), 0.12 * math.sin(TAU * i / 10), z + 0.022 + k * 0.042) for i in range(11)]
                    part.tube(ring, 0.022, "rope", 5, caps=False)
                x += 0.32
            elif kind == "lantern":
                part.tube([(x + 0.05, 0, z), (x + 0.05, 0, z + 0.12)], 0.075, "brass", 7)
                part.tube([(x + 0.05, 0, z + 0.12), (x + 0.05, 0, z + 0.26)], [0.065, 0.05], "crystal", 7)
                part.tube([(x + 0.05, 0, z + 0.26), (x + 0.05, 0, z + 0.31)], [0.085, 0.02], "iron", 7)
                x += 0.24
            else:
                part.tube([(x, 0, z + 0.045), (x + 0.26, 0, z + 0.045)], 0.04, "iron", 7)
                part.tube([(x + 0.22, 0, z + 0.045), (x + 0.26, 0, z + 0.045)], 0.055, "brass", 7)
                x += 0.34
    return part.build()


# ---------------------------------------------------------------- purposeful street clutter
def clutter_crates(kind="food"):
    """Empty slatted crates stacked casually beside the stall they belong to."""
    part = Part(f"market_street_clutter_crates_{kind}")
    if kind == "food":
        crate_box(part, 0, 0, 0, 0.78, 0.56, 0.36, turn=0.08, mat="stall_pale")
        crate_box(part, 0.06, 0.04, 0.36, 0.74, 0.54, 0.32, turn=-0.26, mat="stall_wood")
        crate_box(part, 0.82, 0.08, 0, 0.68, 0.52, 0.34, turn=-0.14, mat="stall_wood", liner="paper_wrap")
        # Two bruised stray oranges left inside the empty crate.
        part.blob((0.72, 0.04, 0.095), (0.055, 0.052, 0.048), "orange", rings=3, sides=6)
        part.blob((0.86, 0.14, 0.092), (0.05, 0.048, 0.046), "citrus_lemon", rings=3, sides=6)
    else:
        crate_box(part, 0, 0, 0, 0.86, 0.58, 0.44, turn=-0.06, mat="stall_wood")
        crate_box(part, 0.04, 0.02, 0.44, 0.7, 0.5, 0.34, turn=0.18, mat="stall_frame")
        # Iron crowbar leaning against the crates & oil tin on top.
        part.tube([(0.54, -0.24, 0.01), (0.44, -0.02, 0.82), (0.42, 0.04, 0.86)], 0.014, "iron", 5)
        part.box((0.02, 0.0, 0.9), (0.16, 0.14, 0.24), "zinc")
        part.tube([(0.02, 0.0, 1.02), (0.02, 0.0, 1.06)], 0.024, "brass", 6)
    return part.build()


def clutter_handcart():
    """A carpenter-built two-wheeled wooden market handcart loaded with crates and a tied sack."""
    part = Part("market_street_handcart")
    r_wheel = 0.34
    bed_z = 0.44
    # Iron axle and two spoked wooden wheels with iron tires.
    part.tube([(-0.56, 0.1, r_wheel), (0.56, 0.1, r_wheel)], 0.024, "iron", 6)
    for sx in (-0.52, 0.52):
        ring = [(sx, 0.1 + r_wheel * math.cos(TAU * i / 14), r_wheel + r_wheel * math.sin(TAU * i / 14)) for i in range(15)]
        part.tube(ring, 0.024, "stall_frame", 5, caps=False)
        tire = [(sx, 0.1 + (r_wheel + 0.016) * math.cos(TAU * i / 14), r_wheel + (r_wheel + 0.016) * math.sin(TAU * i / 14)) for i in range(15)]
        part.tube(tire, 0.012, "iron", 4, caps=False)
        part.tube([(sx - 0.05, 0.1, r_wheel), (sx + 0.05, 0.1, r_wheel)], 0.055, "iron", 7)
        for i in range(8):
            a = TAU * i / 8
            part.beam((sx, 0.1, r_wheel), (sx, 0.1 + (r_wheel - 0.02) * math.cos(a), r_wheel + (r_wheel - 0.02) * math.sin(a)), 0.022, "stall_wood")
    # Longitudinal shafts extending forward (-Y) into push-handles, plus front rest legs.
    for sx in (-0.4, 0.4):
        part.beam((sx, 0.72, bed_z), (sx, -1.28, bed_z + 0.16), 0.062, "stall_frame")
        part.tube([(sx, -1.02, bed_z + 0.14), (sx, -1.32, bed_z + 0.165)], 0.026, "oak_worn", 6)
        # Front resting legs touching the paving.
        part.beam((sx, -0.58, 0), (sx, -0.58, bed_z + 0.04), 0.05, "stall_frame")
        knee_brace(part, (sx, -0.58, 0.24), (sx, -0.32, bed_z + 0.02), 0.036, "stall_frame")
    part.beam((-0.4, -0.58, 0.2), (0.4, -0.58, 0.2), 0.04, "stall_wood")
    # Slatted timber bed and side rails.
    for i in range(5):
        by = -0.56 + i * 0.31
        part.box((0, by, bed_z + 0.05), (0.88, 0.25, 0.036), "stall_wood" if i % 2 else "stall_pale")
    for sx in (-0.43, 0.43):
        for py in (-0.64, 0.04, 0.7):
            part.box((sx, py, bed_z + 0.25), (0.045, 0.045, 0.42), "stall_frame")
        for rz in (bed_z + 0.22, bed_z + 0.42):
            part.box((sx, 0.03, rz), (0.032, 1.38, 0.055), "stall_wood")
    part.box((0, 0.7, bed_z + 0.25), (0.88, 0.04, 0.38), "stall_wood")
    # Load: two tilted crates + a tied canvas sack.
    crate_box(part, -0.02, 0.28, bed_z + 0.07, 0.72, 0.56, 0.36, turn=0.08, mat="stall_pale", liner="paper_wrap")
    heap_fruit(part, -0.02, 0.28, bed_z + 0.07, 0.72, 0.56, 0.36, ["orange", "apple", "canvas_gold"], 901, radius=(0.048, 0.062), turn=0.08, gap_side=-1)
    part.blob((0.02, -0.3, bed_z + 0.22), (0.34, 0.24, 0.18), "canvas_cream", bumps=0.22, freq=2.2, seed=907, rings=4, sides=7)
    part.tube([(-0.18, -0.3, bed_z + 0.08), (0.22, -0.3, bed_z + 0.4), (0.22, -0.3, bed_z + 0.08)], 0.012, "rope", 4)
    return part.build()


def clutter_tarp():
    """Stacked goods on wooden duckboards draped under a wet lashed tarpaulin."""
    part = Part("market_street_tarp")
    duckboard(part, 0, 0, 1.56, 1.04)
    # Underlying crate edges peeking out at the base.
    crate_box(part, -0.34, 0.04, 0.06, 0.74, 0.68, 0.56, turn=0.04, mat="stall_wood")
    crate_box(part, 0.38, -0.04, 0.06, 0.64, 0.62, 0.78, turn=-0.05, mat="stall_pale")
    # Draped wet canvas tarpaulin covering the stack, sagging between the two heights.
    nx, ny = 10, 8
    verts, uvs, faces = [], [], []
    for j in range(ny + 1):
        v = j / ny
        y = -0.52 + 1.04 * v
        for i in range(nx + 1):
            u = i / nx
            x = -0.86 + 1.72 * u
            # Envelope follows the stepped crate stack, draping down to the duckboard at edges.
            edge_x = min(1.0, (0.5 - abs(u - 0.5)) * 4.5)
            edge_y = min(1.0, (0.5 - abs(v - 0.5)) * 4.0)
            top_h = 0.66 + 0.22 * (1 / (1 + math.exp(-(x - 0.02) * 8.0)))
            fold = 0.024 * math.sin(u * 14 + v * 5) * (1 - 0.5 * edge_x * edge_y)
            z = 0.12 + (top_h - 0.12) * (edge_x * edge_y) ** 0.45 + fold
            verts.append((x, y, z))
            uvs.append((x, y))
    for j in range(ny):
        for i in range(nx):
            a = j * (nx + 1) + i
            faces.append((a, a + 1, a + nx + 2, a + nx + 1))
    part.add(verts, faces, "canvas_slate", True, uvs)
    # Hemp ropes lashing the tarpaulin over the stack down to the pallet corners.
    for rx in (-0.42, 0.36):
        top_z = 0.68 if rx < 0 else 0.89
        part.tube([(rx, -0.52, 0.08), (rx, -0.4, top_z), (rx, 0.4, top_z), (rx, 0.52, 0.08)], 0.013, "rope", 4)
    return part.build()


def clutter_peelings():
    """Orange & lemon peels, torn greens leaves and a broken crate slat collected around a street drain."""
    part = Part("market_street_peelings")
    rng = random.Random(977)
    for i in range(14):
        ang = rng.uniform(0, TAU)
        dist = rng.uniform(0.24, 0.62)
        px, py = math.cos(ang) * dist, math.sin(ang) * dist
        mat = rng.choice(["orange", "orange", "citrus_lemon", "greens", "greens_pale"])
        part.blob((px, py, 0.014), (rng.uniform(0.024, 0.052), rng.uniform(0.016, 0.032), 0.012), mat, bumps=0.35, freq=3, seed=980 + i, rings=2, sides=5, smooth=False)
    # A wet broken crate slat washed up near the grate.
    part.at(0.38, -0.26, 0.012, rz=0.65)
    part.box((0, 0, 0), (0.34, 0.065, 0.016), "stall_wood")
    part.at()
    return part.build()


# ---------------------------------------------------------------- standalone city stalls (models/city.py)
def city_stall(seed, awning_mat):
    """Carpenter-built standalone market stall for the ordinary street (`stall-red`, `stall-gold`, `stall-purple`).
    Fits within width 5.4 m (-2.7..2.7), depth -1.5..2.1, height 3.5 m. Customers stand on -Y."""
    part = Part(f"stall_{seed}")
    w, d, h = 5.4, 2.0, 3.1
    # Shift origin so back sits at y = 1.9 and front counter at y = 0.0 (matching original `market_stall`).
    part.at(0, -0.1, 0)
    dx, dw = framed_back(part, w, d, h, seed * 13 + 7, door_kind=["dutch", "curtain", "plank"][seed % 3], vent=True, curtain_mat="canvas_cream")
    framed_side(part, -w / 2 + 0.05, 0.05, d - 0.14, h, seed * 17 + 1, open_top=(seed == 2))
    framed_side(part, w / 2 - 0.05, 0.05, d - 0.14, h, seed * 17 + 2, open_top=(seed == 3))
    interior_fitout(part, w, d, h, seed * 23 + 3, door_x=dx, door_w=dw)
    carpenter_counter(part, -w / 2 + 0.12, w / 2 - 0.12, -0.28, 0.86, 1.0, seed * 29, ("panels", "slats", "zinc")[seed - 1])
    for x in (-w / 2 + 0.08, w / 2 - 0.08):
        iron_post(part, x, -0.82, 2.7, 0.45, 1.0)
        knee_brace(part, (x, -0.82, 2.15), (x, -0.25, 2.68), 0.06, "stall_frame")
    mats = [awning_mat, "canvas_cream"] if seed != 3 else [awning_mat]
    canvas_awning(part, -w / 2 - 0.28, w / 2 + 0.28, (2.15, 3.5), (-1.45, 2.62), 0.34, mats, seed * 31, scallop=0.11 if seed != 3 else 0.0, sag=0.065, stripe=0.45)

    # Hanging lanterns along the front eaves.
    for x in (-1.75, 0.0, 1.75):
        part.beam((x, -1.15, 2.6), (x, -1.15, 2.25), 0.022, "iron")
        part.tube([(x, -1.15, 2.25), (x, -1.15, 2.16)], [0.05, 0.14], "iron", 6, smooth=False)
        part.tube([(x, -1.15, 2.16), (x, -1.15, 1.94)], [0.11, 0.085], "lamp", 6, smooth=False)
        part.tube([(x, -1.15, 1.94), (x, -1.15, 1.88)], [0.09, 0.02], "iron", 6, smooth=False)

    # Customer stools out front on -Y.
    for x in (-1.55, -0.35, 1.25):
        stool(part, x, -0.88, 0, h=0.52, turn=x * 1.7)

    # Each of the 3 city stalls belongs to a distinct trade!
    if seed == 1:
        # Soup & tea counter: steaming pot, bowls, brass urn, price slate, stacked crates at side.
        part.at(-1.2, 0.14, 1.0)
        part.tube([(0, 0, 0), (0, 0, 0.08)], [0.24, 0.22], "iron", 12, smooth=False)
        part.tube([(0, 0, 0.02), (0, 0, 0.065)], 0.21, "amber", 10, caps=False)
        part.tube([(0, 0, 0.08), (0, 0, 0.34)], [0.21, 0.23], "pewter", 14, caps=False)
        part.tube([(0, 0, 0.3), (0, 0, 0.31)], 0.21, "canvas_gold", 12)
        for bx, by, n in ((0.45, -0.1, 3), (0.72, 0.06, 2), (-0.42, -0.08, 1)):
            for k in range(n):
                part.tube([(bx, by, k * 0.032), (bx, by, k * 0.032 + 0.07)], [0.045, 0.08], "ceramic", 10)
        part.at(1.2, 0.12, 1.0)
        part.box((0, 0, 0.18), (0.32, 0.024, 0.26), "stall_pale")
        part.box((0, -0.01, 0.18), (0.26, 0.016, 0.2), "chalk_slate")
        part.at()
        displays.spread(part, "tea", 0.62, 0.32, 0.12, 1.0)
        displays.spread(part, "bread", 0.42, 2.0, 0.12, 1.0)
    elif seed == 2:
        # Solar citrus, greens & glass trader.
        crate_box(part, -1.35, 0.12, 1.0, 0.85, 0.62, 0.2, turn=0.06, tilt=-0.18, mat="stall_pale", liner="paper_wrap")
        heap_fruit(part, -1.35, 0.12, 1.0, 0.85, 0.62, 0.2, ["orange", "orange", "citrus_lemon", "canvas_gold"], 1201, radius=(0.048, 0.064), turn=0.06, tilt=-0.18)
        crate_box(part, -0.25, 0.14, 1.0, 0.78, 0.58, 0.2, turn=-0.07, tilt=-0.16, mat="stall_wood", liner="paper_wrap")
        heap_greens(part, -0.25, 0.14, 1.0, 0.78, 0.58, 0.2, 1207, turn=-0.07, tilt=-0.16)
        displays.spread(part, "glass", 0.85, 1.5, 0.12, 1.0)
    else:
        # Cloth, rope & steam fittings trader.
        for k, (bz, by, mat) in enumerate(((1.08, 0.06, "canvas_red"), (1.16, 0.2, "canvas_gold"), (1.24, 0.34, "teal_cloth"))):
            part.tube([(-1.9, by, bz), (-0.7, by, bz)], 0.078, mat, 9)
        for k in range(3):
            ring = [(0.25 + 0.16 * math.cos(TAU * i / 12), 0.12 + 0.16 * math.sin(TAU * i / 12), 1.025 + k * 0.045) for i in range(13)]
            part.tube(ring, 0.024, "rope", 5, caps=False)
        displays.spread(part, "cloth", 0.32, -0.28, 0.12, 1.0)
        displays.spread(part, "fittings", 0.85, 1.5, 0.12, 1.0)

    # Supply crates tucked at the back corner outside.
    crate_box(part, -2.0, 2.32, 0, 0.72, 0.52, 0.36, turn=0.14, mat="stall_pale")
    barrel(part, 2.1, 2.28, 0, r=0.28, h=0.76, lid=False, tilt_lid=True)
    part.at()
    return part.build()
