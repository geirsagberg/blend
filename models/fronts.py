"""Layered shopfront architecture, upper-floor life and modular trade displays for Market Street.

Front faces -Y, building depth runs into +Y, Z is up. Every hanging sign uses a carved 3D symbol with no letters."""

import math
import random

from kit import PALETTE, Part, bezier, rounded_path
import stalls

TAU = 2 * math.pi

PALETTE |= {
    "door_red": "#934338",
    "door_green": "#386959",
    "door_tar": "#48474a",
    "door_blue": "#58758a",
    "door_gray": "#897f70",
    "lead": "#4a4f55",
    "soil": "#33271d",
    "linen": "#b3a893",
    "sheet_red": "#74190b",
    "indigo": "#2c3057",
    "teal_cloth": "#3f6d6b",
    "purple": "#4a3a56",
    "cream": "#b9ae98",
    "ceramic": "#c3beb2",
    "glaze": "#557468",
    "brass": "#9a7136",
    "copper_worn": "#8f5234",
    "glass_amber": "#d68c2e",
    "glass_green": "#2e6b54",
    "bread_crust": "#b57b3c",
    "citrus_lemon": "#d4b434",
    "greens_pale": "#7c9442",
    "coral": "#a65a42",
    "rope": "#9c8460",
    "ashlar_wet": "#7a7567",
    "oak_worn": "#8a6a48",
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
    "chalk_slate": "#282c30",
    "paper_wrap": "#c2a87c",
    "straw": "#93843f",
}

SHOP_PAINTS = ("door_green", "door_red", "door_blue", "door_tar", "girder", "timber")


# ---------------------------------------------------------------- architectural layers
def pilaster(part, x, z0, z1, style="stone", paint="timber"):
    """A vertical ground-floor pier: dressed stone pilaster, fluted cast-iron column, or paneled timber pilaster."""
    h = z1 - z0
    if style == "iron":
        # Cast-iron column on square pedestal with shaft collars and molded cap.
        part.box((x, -0.14, z0 + 0.34), (0.38, 0.34, 0.68), "stone_dark")
        part.box((x, -0.15, z0 + 0.72), (0.32, 0.3, 0.1), "iron")
        part.tube([(x, -0.15, z0 + 0.76), (x, -0.15, z1 - 0.24)], [0.125, 0.11], "iron", 10)
        for rz in (z0 + 1.05, z0 + h * 0.56, z1 - 0.34):
            part.tube([(x, -0.15, rz - 0.03), (x, -0.15, rz + 0.03)], 0.145, "iron", 10, smooth=False)
        part.box((x, -0.14, z1 - 0.14), (0.38, 0.34, 0.22), "iron")
        part.box((x, -0.17, z1 - 0.03), (0.44, 0.38, 0.08), "stone_dark")
    elif style == "timber":
        # Painted timber shopfront pilaster with recessed bead panel and stone foot.
        part.box((x, -0.13, z0 + 0.22), (0.4, 0.3, 0.44), "stone_dark")
        part.box((x, -0.11, z0 + 0.44 + (h - 0.62) / 2), (0.36, 0.26, h - 0.62), paint)
        part.box((x, -0.18, z0 + 0.52 + (h - 0.84) / 2), (0.18, 0.14, max(0.3, h - 0.9)), "oak_worn")
        part.box((x, -0.16, z1 - 0.12), (0.44, 0.36, 0.24), paint)
    else:
        # Rusticated stone pilaster with plinth, shaft blocks and console capital.
        part.box((x, -0.14, z0 + 0.36), (0.48, 0.34, 0.72), "stone_dark")
        part.box((x, -0.1, z0 + 0.72 + (h - 0.96) / 2), (0.4, 0.26, h - 0.96), "stone_dark")
        steps = max(2, int((h - 1.0) / 0.65))
        for i in range(steps):
            if i % 2 == 0:
                bz = z0 + 0.8 + (i + 0.5) * (h - 1.05) / steps
                part.box((x, -0.16, bz), (0.44, 0.14, 0.34), "ashlar_wet")
        part.box((x, -0.16, z1 - 0.14), (0.5, 0.38, 0.28), "stone_dark")


def fascia_cornice(part, x0, x1, z_bot, paint="door_green", brackets=()):
    """A shopfront fascia board with a projecting molded cornice, lead flashing lip and corbel brackets."""
    w = x1 - x0
    cx = (x0 + x1) / 2
    fh = 0.54
    # Lower architrave molding and painted fascia board.
    part.box((cx, -0.16, z_bot + 0.05), (w + 0.12, 0.34, 0.1), "timber")
    part.box((cx, -0.14, z_bot + 0.1 + fh / 2), (w, 0.28, fh), paint)
    # Recessed fascia framing trim strips.
    for dz in (0.16, 0.1 + fh - 0.06):
        part.box((cx, -0.27, z_bot + dz), (w - 0.18, 0.05, 0.05), "oak_worn")
    # Projecting stepped cornice with weather-shedding iron/lead flashing.
    cz = z_bot + 0.1 + fh
    part.box((cx, -0.21, cz + 0.08), (w + 0.26, 0.46, 0.16), "stone_dark")
    part.box((cx, -0.26, cz + 0.2), (w + 0.4, 0.56, 0.12), "stone_dark")
    part.box((cx, -0.28, cz + 0.28), (w + 0.44, 0.58, 0.045), "iron")
    for bx in brackets:
        part.box((bx, -0.26, z_bot + 0.36), (0.22, 0.32, 0.46), "stone_dark")
        part.box((bx, -0.34, cz - 0.02), (0.26, 0.34, 0.16), "stone_dark")


def stall_riser(part, x, w, z_top=1.02, paint="timber", vent=True):
    """A layered stall riser below a shopfront window: stone curb, paneled timber/tile wainscot, sill and cellar vent."""
    # Stone street curb plinth.
    part.box((x, -0.11, 0.14), (w + 0.18, 0.3, 0.28), "stone_dark")
    rh = max(0.32, z_top - 0.28)
    rz = 0.28 + rh / 2
    part.box((x, -0.06, rz), (w + 0.06, 0.22, rh), paint)
    panels = max(2, round(w / 1.15))
    pw = (w - 0.18) / panels
    for i in range(panels):
        px = x - (w - 0.18) / 2 + (i + 0.5) * pw
        part.box((px, -0.15, rz), (pw - 0.12, 0.08, rh - 0.16), "oak_worn")
        part.box((px, -0.175, rz), (pw - 0.2, 0.05, rh - 0.24), paint)
    if vent and w >= 2.2:
        # Cast-iron cellar ventilation grille centered low in the stall riser.
        part.box((x, -0.19, 0.46), (0.76, 0.05, 0.26), "night")
        part.box((x, -0.20, 0.46), (0.82, 0.05, 0.05), "iron")
        part.box((x, -0.20, 0.58), (0.82, 0.05, 0.04), "iron")
        part.box((x, -0.20, 0.34), (0.82, 0.05, 0.04), "iron")
        for k in range(5):
            part.box((x - 0.3 + k * 0.15, -0.20, 0.46), (0.035, 0.05, 0.24), "iron")
    # Projecting molded display sill.
    part.box((x, -0.14, z_top + 0.04), (w + 0.26, 0.46, 0.12), "stone_dark")
    part.box((x, 0.24, z_top + 0.06), (w - 0.06, 0.48, 0.06), "oak_worn")


def shop_bay(part, x, w, z_bot=1.05, z_top=3.6, paint="door_green", lit=True, cols=None, rows=3):
    """A deep recessed shopfront display window with stall riser, timber display deck, mullions, transom and baked warm glow.
    Returns its wall hole `(left, right, bottom, top)`."""
    h = z_top - z_bot
    cz = (z_bot + z_top) / 2
    if cols is None:
        cols = max(3, round(w / 0.82))
    stall_riser(part, x, w, z_bot, paint, vent=w >= 2.4)
    # Recessed interior walls & ceiling of the display bay (0.62 m deep) so wares stand in warm architectural depth.
    back_mat = "hearth" if lit else "night"
    part.box((x, 0.62, cz), (w, 0.04, h), back_mat)
    for s in (-1, 1):
        part.box((x + s * (w / 2 - 0.03), 0.31, cz), (0.06, 0.62, h), "oak_worn" if lit else "timber")
    part.box((x, 0.31, z_top - 0.03), (w, 0.62, 0.06), "oak_worn" if lit else "timber")
    # Deep display shelf inside the window, and a second upper half-shelf.
    part.box((x, 0.34, z_bot + 0.04), (w - 0.08, 0.56, 0.07), "oak_worn")
    if h > 2.0:
        part.box((x, 0.46, z_bot + h * 0.48), (w - 0.16, 0.28, 0.045), "oak")
    # Recessed outer glass frame & glazing bars (sitting at y = 0.06, behind the projecting sill).
    for s in (-1, 1):
        part.box((x + s * (w / 2 - 0.05), 0.06, cz), (0.1, 0.14, h), paint)
    part.box((x, 0.06, z_top - 0.05), (w, 0.14, 0.1), paint)
    part.box((x, 0.06, z_bot + 0.05), (w, 0.14, 0.1), paint)
    # Transom rail near the top, with warm leaded panes above.
    transom = z_top - min(0.55, h * 0.24)
    part.box((x, 0.05, transom), (w, 0.13, 0.075), paint)
    for i in range(1, cols):
        mx = x + w * (i / cols - 0.5)
        part.box((mx, 0.07, cz), (0.042, 0.08, h), "iron")
    for i in range(1, rows):
        mz = z_bot + (transom - z_bot) * i / rows
        part.box((x, 0.08, mz), (w, 0.06, 0.032), "iron")
    if lit:
        # Bake warm light from the shopfront onto the display shelf, sill, reveals, stall riser, pilasters and cornice!
        part.emit((x, -0.05, z_bot + h * 0.42), radius=max(2.8, w * 0.95), power=1.05, facing=(0, -1, 0))
        if w > 3.5:
            for s in (-1, 1):
                part.emit((x + s * w * 0.28, -0.05, z_bot + h * 0.36), radius=2.5, power=0.75, facing=(0, -1, 0))
    return (x - w / 2, x + w / 2, 0.0, z_top)


def worn_step(part, x, w=1.4, z=0.0, lit=True, scraper=True):
    """A worn two-tier stone doorstep with a hollowed pale center tread and an iron boot-scraper beside it."""
    part.box((x, -0.22, z + 0.06), (w + 0.5, 0.54, 0.12), "stone_dark")
    part.box((x, -0.32, z + 0.125), (w * 0.62, 0.28, 0.016), "ashlar_wet")
    part.box((x, -0.24, z + 0.132), (w * 0.44, 0.22, 0.012), "oak_worn")
    if scraper:
        sx = x + w / 2 + 0.28
        part.box((sx, -0.26, z + 0.14), (0.24, 0.22, 0.05), "stone_dark")
        for dx in (-0.09, 0.09):
            part.box((sx + dx, -0.26, z + 0.24), (0.025, 0.03, 0.18), "iron")
        part.box((sx, -0.26, z + 0.24), (0.2, 0.016, 0.07), "iron")
    if lit:
        part.emit((x, -0.14, z + 2.2), radius=2.6, power=0.75, facing=(0, -1, 0))


def cellar_hatch(part, x, w=1.45):
    """Sloped double-leaf timber cellar doors on a low stone curb right against the wall."""
    d = 0.72
    part.box((x, -d / 2, 0.06), (w + 0.18, d + 0.12, 0.12), "stone_dark")
    # Sloped side cheeks and double timber leaves with central seam, iron strap hinges and lifting rings.
    for s in (-1, 1):
        px = x + s * (w / 4 + 0.01)
        verts = [
            (px - w / 4 + 0.01, -d, 0.11),
            (px + w / 4 - 0.01, -d, 0.11),
            (px + w / 4 - 0.01, -0.02, 0.34),
            (px - w / 4 + 0.01, -0.02, 0.34),
            (px - w / 4 + 0.01, -d, 0.16),
            (px + w / 4 - 0.01, -d, 0.16),
            (px + w / 4 - 0.01, -0.02, 0.39),
            (px - w / 4 + 0.01, -0.02, 0.39),
        ]
        part.add(verts, [(4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (3, 0, 4, 7)], "oak")
        for t in (0.28, 0.72):
            hy = -d + t * (d - 0.05)
            hz = 0.165 + t * 0.23
            part.box((px + s * (w * 0.1), hy, hz), (w * 0.32, 0.05, 0.025), "iron")
        part.box((px - s * 0.16, -d + 0.16, 0.21), (0.09, 0.09, 0.028), "brass")


def cellar_grate(part, x, w=1.25):
    """A cast-iron cellar pavement grating flush in a stone kerb beside the wall."""
    d = 0.56
    part.box((x, -d / 2 - 0.04, 0.025), (w + 0.16, d + 0.14, 0.05), "stone_dark")
    part.box((x, -d / 2 - 0.04, 0.03), (w - 0.06, d - 0.06, 0.04), "night")
    for s in (-1, 1):
        part.box((x, -0.04 - (0 if s > 0 else d), 0.052), (w, 0.05, 0.03), "iron")
        part.box((x + s * w / 2, -d / 2 - 0.04, 0.052), (0.05, d + 0.04, 0.03), "iron")
    bars = max(5, round(w / 0.12))
    for i in range(1, bars):
        bx = x - w / 2 + i * w / bars
        part.box((bx, -d / 2 - 0.04, 0.054), (0.028, d - 0.04, 0.024), "iron")


def gutter_downpipe(part, x, h, x_eaves0=None, x_eaves1=None, out=0.18):
    """Half-round eaves gutter (optional span), flared hopper head, clipped downpipe and bottom shoe into a street gutter channel."""
    if x_eaves0 is not None and x_eaves1 is not None:
        ew = x_eaves1 - x_eaves0
        ex = (x_eaves0 + x_eaves1) / 2
        part.tube([(x_eaves0, -out - 0.04, h - 0.12), (x_eaves1, -out - 0.04, h - 0.12)], 0.085, "iron", 6, smooth=False)
        for k in range(max(2, round(ew / 2.6))):
            gx = x_eaves0 + (k + 0.5) * ew / max(2, round(ew / 2.6))
            part.box((gx, -out / 2 - 0.02, h - 0.14), (0.04, out + 0.1, 0.04), "iron")
    # Flared rainwater hopper head at top of downpipe.
    part.box((x, -out - 0.02, h - 0.34), (0.32, 0.24, 0.28), "iron", taper=1.25)
    # Clipped pipe running down to a shoe & cast street gutter channel.
    part.tube(rounded_path([(x, -out, h - 0.45), (x, -out, 0.36), (x, -out - 0.24, 0.14)], 0.16, 3), 0.072, "iron", 8)
    for z in range(1, int(h) - 1, 2):
        part.box((x, -out / 2, z + 0.6), (0.26, out + 0.12, 0.065), "iron")
    # Stone & iron street gutter channel carrying water away from the wall foot.
    part.box((x, -out - 0.44, 0.025), (0.34, 0.62, 0.05), "stone_dark")
    part.box((x, -out - 0.44, 0.042), (0.16, 0.56, 0.022), "night")
    for s in (-1, 1):
        part.box((x + s * 0.09, -out - 0.44, 0.048), (0.04, 0.58, 0.025), "iron")


def wall_lantern(part, x, z, out=0.58, emit_power=1.15):
    """A scrolled wrought-iron wall bracket with a warm glowing lantern that lights the brick behind it."""
    part.box((x, -0.04, z - 0.1), (0.16, 0.07, 0.46), "iron")
    part.tube(bezier((x, -0.05, z - 0.28), (x, -0.14, z + 0.04), (x, -out * 0.62, z + 0.14), (x, -out, z + 0.02), 7), 0.024, "iron", 6)
    part.tube([(x, -out, z + 0.02), (x, -out, z - 0.06), (x, -out, z - 0.13)], [0.03, 0.15, 0.16], "iron", 6, smooth=False)
    part.tube([(x, -out, z - 0.13), (x, -out, z - 0.34)], [0.115, 0.085], "amber", 6, smooth=False, caps=False)
    part.tube([(x, -out, z - 0.34), (x, -out, z - 0.4)], [0.095, 0.025], "iron", 6, smooth=False)
    for i in range(4):
        a = TAU * i / 4 + math.pi / 4
        part.beam((x + 0.12 * math.cos(a), -out + 0.12 * math.sin(a), z - 0.13), (x + 0.09 * math.cos(a), -out + 0.09 * math.sin(a), z - 0.35), 0.015, "brass")
    # Bake warm light onto the brick wall and trim behind the lamp!
    part.emit((x, -out * 0.72, z - 0.22), radius=2.9, power=emit_power)


# ---------------------------------------------------------------- upper-floor details
def shutter_pair(part, x, z, w, h, mat="door_green", ajar=0.0):
    """A pair of louvered wooden shutters hinged on either side of a window."""
    sw = min(w * 0.48, 0.56)
    frame = part.matrix.copy()
    for s in (-1, 1):
        angle = ajar * s if s > 0 else 0.0
        hx = x + s * (w / 2 + 0.04)
        part.at(hx, -0.06, z, rz=angle)
        part.matrix = frame @ part.matrix
        cx = s * (sw / 2 + 0.02)
        part.box((cx, 0, 0), (sw, 0.055, h - 0.04), mat)
        part.box((cx, -0.02, 0), (sw - 0.08, 0.04, h - 0.16), "timber")
        slats = max(3, min(5, round(h / 0.36)))
        for k in range(slats):
            sz = -h / 2 + 0.14 + (k + 0.5) * (h - 0.28) / slats
            part.box((cx, -0.036, sz), (sw - 0.1, 0.032, 0.065), mat)
        for hz in (-h * 0.34, h * 0.34):
            part.box((s * 0.08, -0.035, hz), (0.16, 0.02, 0.035), "iron")
        part.matrix = frame


def window_box(part, x, z_sill, w, seed=0):
    """A timber planter box on iron brackets under a sill, with soil, leafy sprigs and flowers."""
    rng = random.Random(seed)
    bw = min(w + 0.12, 1.55)
    part.box((x, -0.22, z_sill + 0.12), (bw, 0.26, 0.22), "stall_wood")
    part.box((x, -0.22, z_sill + 0.235), (bw + 0.04, 0.28, 0.035), "stall_frame")
    part.box((x, -0.22, z_sill + 0.21), (bw - 0.08, 0.2, 0.04), "stall_frame")
    for s in (-1, 1):
        part.beam((x + s * bw * 0.38, -0.02, z_sill - 0.16), (x + s * bw * 0.38, -0.32, z_sill + 0.02), 0.035, "iron")
    clumps = max(3, min(4, round(bw / 0.35)))
    bloom_mat = rng.choice(["coral", "cream", "canvas_gold", "canvas_red"])
    for i in range(clumps):
        fx = x - bw * 0.36 + i * (bw * 0.72) / max(1, clumps - 1)
        fy = -0.22 + rng.uniform(-0.04, 0.04)
        r = rng.uniform(0.09, 0.14)
        part.blob((fx, fy, z_sill + 0.28 + r * 0.4), (r * 1.2, r * 0.95, r * 1.05), "greens", bumps=0.35, freq=3.5, seed=seed + i, rings=3, sides=5, smooth=False)
        if i % 2 == 0:
            part.blob((fx + rng.uniform(-0.04, 0.04), fy - 0.05, z_sill + 0.34 + r * 0.6), (0.05, 0.045, 0.05), bloom_mat, rings=3, sides=4)


def birdcage(part, x, z, side=1):
    """A brass wire birdcage hanging from an iron scroll bracket beside an upper window."""
    hx = x + side * 0.24
    part.box((hx, -0.03, z), (0.06, 0.05, 0.26), "iron")
    part.tube([(hx, -0.04, z + 0.08), (hx, -0.44, z + 0.08)], 0.016, "iron", 5)
    part.beam((hx, -0.04, z - 0.08), (hx, -0.32, z + 0.08), 0.018, "iron")
    cy, cz = -0.42, z - 0.32
    part.tube([(hx, cy, z + 0.08), (hx, cy, cz + 0.24)], 0.008, "brass", 4)
    part.tube([(hx, cy, cz - 0.16), (hx, cy, cz - 0.12)], 0.145, "stall_pale", 8, smooth=False)
    for rz in (cz - 0.12, cz + 0.08):
        part.tube([(hx, cy, rz - 0.008), (hx, cy, rz + 0.008)], 0.14, "brass", 8, smooth=False, caps=False)
    part.tube([(hx, cy, cz + 0.08), (hx, cy, cz + 0.22)], [0.14, 0.03], "brass", 8, smooth=False, caps=False)
    for i in range(6):
        a = TAU * i / 6
        part.beam((hx + 0.135 * math.cos(a), cy + 0.135 * math.sin(a), cz - 0.12), (hx + 0.135 * math.cos(a), cy + 0.135 * math.sin(a), cz + 0.09), 0.009, "brass")


def mended_pane(part, x, z, w, h, y=0.14):
    """Diagonal timber repair battens and a mismatched pale sash rail across a mended window pane."""
    part.box((x - w * 0.18, y, z - h * 0.22), (w * 0.44, 0.035, h * 0.34), "oak_worn")
    part.beam((x - w * 0.38, y - 0.02, z - h * 0.36), (x + w * 0.04, y - 0.02, z - h * 0.06), 0.04, "oak")
    part.beam((x - w * 0.38, y - 0.02, z - h * 0.06), (x + w * 0.04, y - 0.02, z - h * 0.36), 0.04, "oak")


def hoist_beam(part, x, z):
    """A projecting iron/timber loft hoist beam with diagonal tie, spoked pulley wheel and hanging rope & hook."""
    part.box((x, -0.04, z), (0.36, 0.12, 0.44), "iron")
    part.box((x, -0.78, z + 0.06), (0.16, 1.56, 0.2), "iron")
    part.beam((x, -0.04, z + 0.85), (x, -1.25, z + 0.14), 0.045, "iron")
    # Pulley housing and wheel.
    part.box((x, -1.32, z - 0.14), (0.1, 0.22, 0.28), "iron")
    wheel = [(x, -1.32 + 0.14 * math.cos(TAU * i / 10), z - 0.22 + 0.14 * math.sin(TAU * i / 10)) for i in range(11)]
    part.tube(wheel, 0.028, "brass", 5, caps=False)
    # Hanging hoist rope and iron hook.
    part.tube([(x, -1.22, z - 0.22), (x, -1.22, z - 2.3)], 0.018, "stall_pale", 5)
    part.tube([(x, -1.42, z - 0.22), (x, -1.42, z - 1.55)], 0.018, "stall_pale", 5)
    part.tube(bezier((x, -1.22, z - 2.3), (x, -1.32, z - 2.48), (x, -1.12, z - 2.54), (x, -1.16, z - 2.38), 6), 0.022, "iron", 5)


def washing_line(part, x0, x1, z, seed=0):
    """Two wrought-iron wall arms holding a sagging washing line with colorful garments."""
    rng = random.Random(seed)
    span = x1 - x0
    out = 0.72
    for x in (x0, x1):
        part.box((x, -0.03, z), (0.08, 0.06, 0.26), "iron")
        part.beam((x, -0.03, z + 0.06), (x, -out, z + 0.12), 0.026, "iron")
        part.beam((x, -0.03, z - 0.16), (x, -out * 0.65, z + 0.09), 0.02, "iron")
    pts = []
    steps = 10
    for i in range(steps + 1):
        t = i / steps
        sag = 4 * t * (1 - t) * min(0.32, span * 0.08)
        pts.append((x0 + span * t, -out, z + 0.12 - sag))
    part.tube(pts, 0.008, "stall_pale", 4)
    cloths = ("canvas_cream", "canvas_red", "canvas_slate", "canvas_moss", "cream", "canvas_gold")
    count = max(3, min(7, round(span / 0.58)))
    for i in range(count):
        t = (i + 0.6) / (count + 0.2)
        gx = x0 + span * t
        sag = 4 * t * (1 - t) * min(0.32, span * 0.08)
        gz = z + 0.11 - sag
        gw = rng.uniform(0.32, 0.52)
        gh = rng.uniform(0.46, 0.82)
        cmat = cloths[(seed + i * 2) % len(cloths)]
        # Slight breeze flutter so garments hang naturally.
        lean = rng.uniform(-0.08, 0.08)
        verts = [
            (gx - gw / 2, -out, gz),
            (gx + gw / 2, -out, gz),
            (gx + gw / 2 * 0.94, -out - 0.07 + lean, gz - gh),
            (gx - gw / 2 * 0.94, -out - 0.04 + lean, gz - gh),
        ]
        part.add(verts, [(0, 1, 2, 3)], cmat)


def stovepipe(part, x, z_start, h_top, elbow=False, out=0.22):
    """An external iron stovepipe with optional cranked elbow, wall bands, guy-stay and conical rain cap."""
    pts = [(x, 0.08, z_start), (x, -out, z_start + 0.35)]
    if elbow:
        pts += [(x, -out, z_start + 2.2), (x + 0.55, -out, z_start + 2.9), (x + 0.55, -out, h_top + 2.4)]
        top_x = x + 0.55
    else:
        pts += [(x, -out, h_top + 2.6)]
        top_x = x
    part.tube(rounded_path(pts, 0.22, 3), 0.14, "iron", 8)
    tz = pts[-1][2]
    part.tube([(top_x, -out, tz + 0.08), (top_x, -out, tz + 0.32)], [0.27, 0.04], "iron", 8, smooth=False)
    for z in range(int(z_start) + 1, int(h_top), 3):
        bx = top_x if elbow and z > z_start + 2.6 else x
        part.box((bx, -out / 2, z), (0.38, out + 0.12, 0.06), "iron")


# ---------------------------------------------------------------- hanging trade signs (carved 3D symbols, NO letters)
def sign_bracket(part, x, z, reach=0.88):
    """A scrolled wrought-iron bracket sticking out from the wall at y = 0."""
    part.box((x, -0.04, z), (0.1, 0.07, 0.58), "iron")
    part.tube([(x, -0.04, z + 0.22), (x, -reach, z + 0.22)], 0.022, "iron", 6)
    part.beam((x, -0.04, z - 0.24), (x, -reach * 0.62, z + 0.22), 0.02, "iron")
    # Decorative wrought scroll under the arm.
    part.tube(bezier((x, -0.08, z + 0.02), (x, -0.28, z - 0.08), (x, -0.34, z + 0.18), (x, -0.52, z + 0.21), 7), 0.015, "iron", 5)
    for ry in (-reach * 0.36, -reach * 0.82):
        part.tube([(x, ry, z + 0.22), (x, ry, z + 0.06)], 0.012, "iron", 5)


def trade_sign(part, kind, x, z):
    """Carved 3D symbol hanging sign for each trade — readable at a glance with zero letters."""
    sign_bracket(part, x, z, 1.0)
    cy, cz = -0.62, z - 0.28
    # Subtle warm light baked onto the sign symbol from the adjacent shopfront & lantern.
    part.emit((x, cy, cz + 0.12), radius=1.2, power=0.6)
    if kind == "glassblower":
        # Iron ring framing a glowing amber blown-glass flask silhouette.
        ring = [(x, cy + 0.3 * math.cos(TAU * i / 14), cz + 0.3 * math.sin(TAU * i / 14)) for i in range(15)]
        part.tube(ring, 0.024, "iron", 6, caps=False)
        part.tube([(x, cy, cz - 0.22), (x, cy, cz - 0.06), (x, cy, cz + 0.08), (x, cy, cz + 0.22)], [0.06, 0.16, 0.055, 0.075], "glass_amber", 10)
        part.tube([(x, cy, cz - 0.22), (x, cy, cz - 0.19)], 0.09, "brass", 8, smooth=False)
    elif kind == "valves":
        # Cast-brass spoked valve handwheel hanging vertically.
        ring = [(x, cy + 0.28 * math.cos(TAU * i / 14), cz + 0.28 * math.sin(TAU * i / 14)) for i in range(15)]
        part.tube(ring, 0.036, "collar", 6, caps=False)
        for i in range(5):
            a = TAU * i / 5
            part.beam((x, cy, cz), (x, cy + 0.27 * math.cos(a), cz + 0.27 * math.sin(a)), 0.032, "collar")
        part.tube([(x - 0.07, cy, cz), (x + 0.07, cy, cz)], 0.075, "iron", 8, smooth=False)
    elif kind == "chandler":
        # Iron hoop with three carved cream candles and bright brass flames.
        part.box((x, cy, cz - 0.18), (0.06, 0.52, 0.055), "iron")
        for dy, ch in ((-0.16, 0.26), (0.0, 0.34), (0.16, 0.24)):
            part.tube([(x, cy + dy, cz - 0.16), (x, cy + dy, cz - 0.16 + ch)], 0.044, "cream", 8)
            part.blob((x, cy + dy, cz - 0.1 + ch), (0.028, 0.032, 0.068), "amber", rings=4, sides=6)
    elif kind == "tailor":
        # Giant open brass-and-iron tailor's shears suspended horizontally.
        for s in (-1, 1):
            part.beam((x, cy - 0.32, cz + s * 0.18), (x, cy + 0.34, cz - s * 0.14), 0.042, "cream")
            loop = [(x, cy - 0.35 + 0.08 * math.cos(TAU * i / 10), cz + s * 0.21 + 0.08 * math.sin(TAU * i / 10)) for i in range(11)]
            part.tube(loop, 0.02, "collar", 5, caps=False)
        part.blob((x, cy - 0.02, cz + 0.02), (0.04, 0.04, 0.04), "brass", rings=4, sides=6)
    elif kind == "bakery":
        # Carved golden braided pretzel / loaf ring hanging in an iron collar.
        ring = [(x, cy + 0.26 * math.cos(TAU * i / 14), cz + 0.22 * math.sin(TAU * i / 14)) for i in range(15)]
        part.tube(ring, 0.052, "bread_crust", 7, caps=False)
        part.beam((x, cy - 0.22, cz - 0.12), (x, cy + 0.22, cz + 0.14), 0.055, "bread_crust")
        part.beam((x, cy + 0.22, cz - 0.12), (x, cy - 0.22, cz + 0.14), 0.055, "bread_crust")
    elif kind == "pawnshop":
        # Classic three gilded brass pawnbroker's balls on a wrought T-bar.
        part.box((x, cy, cz + 0.18), (0.05, 0.48, 0.045), "iron")
        for dy, dz in ((-0.16, 0.04), (0.16, 0.04), (0.0, -0.18)):
            part.tube([(x, cy + dy, cz + 0.18), (x, cy + dy, cz + dz + 0.09)], 0.015, "iron", 5)
            part.blob((x, cy + dy, cz + dz), (0.105, 0.105, 0.105), "collar", rings=6, sides=10)
    elif kind == "tearoom":
        # Beaten-copper steaming teapot silhouette.
        part.blob((x, cy, cz - 0.04), (0.09, 0.19, 0.16), "copper_worn", rings=6, sides=10)
        part.tube([(x, cy, cz + 0.11), (x, cy, cz + 0.17)], [0.09, 0.03], "brass", 8)
        part.tube(bezier((x, cy - 0.16, cz - 0.04), (x, cy - 0.28, cz + 0.02), (x, cy - 0.26, cz + 0.12), (x, cy - 0.34, cz + 0.14), 6), 0.028, "copper_worn", 6)
        part.tube(bezier((x, cy + 0.16, cz + 0.06), (x, cy + 0.3, cz + 0.06), (x, cy + 0.3, cz - 0.12), (x, cy + 0.15, cz - 0.1), 6), 0.024, "brass", 6)
    elif kind == "lamps":
        # Oversized glowing brass lantern hanging from the scroll arm.
        part.tube([(x, cy, cz + 0.22), (x, cy, cz + 0.12)], [0.05, 0.19], "brass", 6, smooth=False)
        part.tube([(x, cy, cz + 0.12), (x, cy, cz - 0.18)], [0.155, 0.115], "amber", 6, smooth=False, caps=False)
        part.tube([(x, cy, cz - 0.18), (x, cy, cz - 0.27)], [0.12, 0.03], "brass", 6, smooth=False)
        for i in range(6):
            a = TAU * i / 6
            part.beam((x + 0.16 * math.cos(a), cy + 0.16 * math.sin(a), cz + 0.12), (x + 0.12 * math.cos(a), cy + 0.12 * math.sin(a), cz - 0.18), 0.018, "iron")
        part.emit((x, cy, cz - 0.03), radius=1.9, power=0.85)
    elif kind == "pottery":
        # Glazed terracotta amphora jug in an iron ring.
        ring = [(x, cy + 0.28 * math.cos(TAU * i / 12), cz + 0.28 * math.sin(TAU * i / 12)) for i in range(13)]
        part.tube(ring, 0.022, "iron", 5, caps=False)
        part.tube([(x, cy, cz - 0.2), (x, cy, cz - 0.04), (x, cy, cz + 0.12), (x, cy, cz + 0.2)], [0.07, 0.145, 0.065, 0.095], "coral", 9)


# ---------------------------------------------------------------- modular trade kits (window display + hanging sign + door tools)
def trade_kit(kind):
    """A self-contained modular trade dressing centered on a shopfront window (x = 0, shelf z = 1.08, y = 0.28),
    with a carved hanging sign at x = -2.2, z = 3.25 and door-side tools at x = +2.35, y = -0.32, z = 0."""
    part = Part(f"market_street_trade_{kind}")
    rng = random.Random(hash(kind) & 0xFFFF)

    # 1. Carved 3D hanging sign mounted clear of any canvas blind, right over the pilaster beside the door.
    if kind != "home":
        trade_sign(part, kind, 2.32, 3.36)

    # 2. Window display sitting on the recessed shelf (y = 0.24..0.46, z = 1.12) & upper shelf (z = 2.25).
    # 3. Tools & wares right beside the door (x = 2.1..2.75, y = -0.42..-0.08, z = 0).
    sy = 0.28
    sz = 1.12
    uz = 2.26
    tx = 2.25
    # Warm interior light baked onto the displayed wares and sign.
    part.emit((0.0, 0.22, sz + 0.55), radius=2.4, power=0.85)

    if kind == "glassblower":
        # Glowing glass flasks, carboys & coiled tubes on both shelves.
        for i, (dx, r, h, mat) in enumerate([(-1.25, 0.14, 0.44, "glass_amber"), (-0.82, 0.18, 0.56, "glass_green"), (-0.32, 0.12, 0.38, "glass_amber"), (0.18, 0.2, 0.62, "glass_green"), (0.72, 0.15, 0.46, "glass_amber"), (1.18, 0.13, 0.42, "glass_green")]):
            part.tube([(dx, sy, sz), (dx, sy, sz + h * 0.35), (dx, sy, sz + h * 0.72), (dx, sy, sz + h)], [r * 0.65, r, r * 0.35, r * 0.42], mat, 9)
        for dx, mat in ((-0.95, "glass_green"), (-0.25, "glass_amber"), (0.45, "glass_green"), (1.05, "glass_amber")):
            part.tube([(dx, 0.44, uz), (dx, 0.44, uz + 0.16), (dx, 0.44, uz + 0.36)], [0.11, 0.13, 0.045], mat, 8)
        # Door tools: iron blowpipes leaning in a timber rack + wooden bottle crate + quenching bucket.
        part.box((tx, -0.24, 0.45), (0.48, 0.26, 0.9), "stall_frame")
        for k in range(4):
            bx = tx - 0.16 + k * 0.11
            part.tube([(bx, -0.26, 0.05), (bx + 0.04, -0.14, 1.85)], 0.016, "iron", 6)
            part.blob((bx + 0.04, -0.14, 1.88), (0.04, 0.04, 0.05), "glass_amber" if k % 2 else "glass_green", rings=4, sides=6)
        stalls.crate_box(part, tx + 0.62, -0.32, 0.0, 0.68, 0.46, 0.36, mat="stall_wood")
        for k in range(3):
            part.tube([(tx + 0.44 + k * 0.18, -0.32, 0.22), (tx + 0.44 + k * 0.18, -0.32, 0.56)], [0.065, 0.025], "glass_green" if k % 2 else "glass_amber", 7)

    elif kind == "valves":
        # Brass flanged valves, handwheels, copper boiler cylinder & pressure gauges in the window.
        part.tube([(-1.1, sy, sz + 0.22), (-0.2, sy, sz + 0.22)], 0.16, "copper_worn", 10)
        part.tube([(-0.95, sy, sz + 0.22), (-0.85, sy, sz + 0.22)], 0.2, "collar", 10, smooth=False)
        part.tube([(-0.4, sy, sz + 0.22), (-0.3, sy, sz + 0.22)], 0.2, "collar", 10, smooth=False)
        for dx in (0.25, 0.85, 1.3):
            part.tube([(dx, sy, sz), (dx, sy, sz + 0.36)], 0.09, "iron", 8)
            part.tube([(dx, sy, sz + 0.36), (dx, sy, sz + 0.46)], 0.16, "collar", 8, smooth=False)
            part.box((dx, sy - 0.08, sz + 0.22), (0.24, 0.06, 0.06), "brass")
        for dx in (-0.8, 0.0, 0.8):
            part.tube([(dx, 0.44, uz + 0.14), (dx, 0.36, uz + 0.14)], 0.13, "brass", 10)
            part.tube([(dx, 0.36, uz + 0.14), (dx, 0.34, uz + 0.14)], 0.1, "cream", 10)
        # Door tools: heavy flanged ceramic/iron pipe elbows on a timber pallet + big iron wrench.
        part.box((tx + 0.25, -0.34, 0.05), (1.05, 0.54, 0.1), "stall_wood")
        part.tube(rounded_path([(tx - 0.1, -0.32, 0.14), (tx - 0.1, -0.32, 0.62), (tx + 0.35, -0.32, 0.62)], 0.18, 5), 0.12, "iron", 9)
        part.tube([(tx + 0.3, -0.32, 0.62), (tx + 0.4, -0.32, 0.62)], 0.17, "collar", 9, smooth=False)
        part.tube([(tx + 0.58, -0.32, 0.1), (tx + 0.58, -0.32, 0.68)], 0.14, "cream", 10)
        part.tube([(tx + 0.58, -0.32, 0.32), (tx + 0.58, -0.32, 0.42)], 0.17, "collar", 10, smooth=False)
        part.beam((tx - 0.28, -0.18, 0.08), (tx - 0.22, -0.08, 1.15), 0.045, "iron")
        part.box((tx - 0.22, -0.1, 1.16), (0.18, 0.06, 0.12), "iron")

    elif kind == "chandler":
        # Clusters of tall cream & ochre pillar candles, hanging taper hoops, tallow jars.
        for dx, n in ((-1.1, 4), (-0.45, 5), (0.35, 4), (1.05, 5)):
            for k in range(n):
                cx = dx + (k - (n - 1) / 2) * 0.1
                ch = 0.22 + ((k * 3 + int(abs(dx * 5))) % 4) * 0.1
                part.tube([(cx, sy + (k % 2) * 0.08 - 0.04, sz), (cx, sy + (k % 2) * 0.08 - 0.04, sz + ch)], 0.042, "cream" if k % 3 else "canvas_gold", 7)
        for dx in (-0.65, 0.55):
            # Hanging candle dipping hoop above.
            ring = [(dx + 0.24 * math.cos(TAU * i / 10), 0.36 + 0.24 * math.sin(TAU * i / 10), uz + 0.38) for i in range(11)]
            part.tube(ring, 0.02, "stall_wood", 5, caps=False)
            for i in range(6):
                a = TAU * i / 6
                part.tube([(dx + 0.22 * math.cos(a), 0.36 + 0.22 * math.sin(a), uz + 0.36), (dx + 0.22 * math.cos(a), 0.36 + 0.22 * math.sin(a), uz + 0.04)], 0.018, "cream", 5)
        # Door tools: tallow barrel + coiled rope bundle + standing wooden taper rack.
        stalls.barrel(part, tx + 0.05, -0.32, r=0.28, h=0.76, lid=False)
        part.tube([(tx + 0.05, -0.32, 0.64), (tx + 0.05, -0.32, 0.7)], 0.25, "cream", 10)
        part.tube([(tx + 0.62, -0.3, 0.04), (tx + 0.62, -0.3, 0.42)], 0.18, "stall_pale", 10, smooth=False)
        for z in (0.14, 0.26, 0.38):
            part.tube([(tx + 0.62, -0.3, z), (tx + 0.62, -0.3, z + 0.04)], 0.2, "stall_pale", 10)

    elif kind == "tailor":
        # Colorful cloth bolts stacked & upright + turned wooden dressmaker's bust in the center!
        mats = ("canvas_wine", "canvas_slate", "glaze", "canvas_gold", "cream", "canvas_red")
        for i, dx in enumerate((-1.25, -0.95, -0.65, 0.72, 1.02, 1.32)):
            ch = 0.56 + (i % 3) * 0.14
            part.tube([(dx, sy, sz), (dx, sy, sz + ch)], 0.11, mats[i % len(mats)], 9)
            part.tube([(dx, sy, sz + ch), (dx, sy, sz + ch + 0.05)], 0.03, "stall_pale", 6)
        # Dressmaker's dummy on tripod stand in the center of the display.
        part.tube([(0.0, sy, sz), (0.0, sy, sz + 0.46)], 0.025, "oak_worn", 6)
        part.tube([(0.0, sy, sz + 0.44), (0.0, sy, sz + 0.64), (0.0, sy, sz + 0.86), (0.0, sy, sz + 1.02)], [0.16, 0.11, 0.18, 0.06], "canvas_cream", 10)
        part.box((0.0, sy, sz + 0.82), (0.36, 0.18, 0.26), "canvas_wine")
        for dx, m in ((-0.7, "canvas_slate"), (0.0, "glaze"), (0.7, "canvas_red")):
            part.box((dx, 0.44, uz + 0.12), (0.52, 0.24, 0.18), m)
        # Door tools: low oak bench with folded cloth bales and a heavy cast-iron pressing iron.
        part.box((tx + 0.25, -0.28, 0.42), (0.95, 0.4, 0.06), "oak_worn")
        for s in (-1, 1):
            part.box((tx + 0.25 + s * 0.38, -0.28, 0.21), (0.08, 0.34, 0.42), "stall_frame")
        part.tube([(tx - 0.02, -0.28, 0.45), (tx - 0.02, -0.28, 0.92)], 0.12, "canvas_slate", 9)
        part.tube([(tx + 0.24, -0.28, 0.45), (tx + 0.24, -0.28, 0.86)], 0.11, "canvas_wine", 9)
        part.box((tx + 0.56, -0.28, 0.5), (0.22, 0.14, 0.1), "iron")

    elif kind == "bakery":
        # Tiered wooden bread shelves heaped with golden round loaves, boules & braided rolls!
        for shelf_z in (sz, sz + 0.48):
            part.box((0.0, sy + 0.04, shelf_z + 0.03), (2.7, 0.42, 0.05), "stall_pale")
            for k in range(7):
                lx = -1.15 + k * 0.38
                part.blob((lx, sy, shelf_z + 0.14), (0.14, 0.11, 0.095), "bread_crust", bumps=0.16, freq=3, seed=k + int(shelf_z * 10), rings=4, sides=7)
        for dx in (-0.85, -0.1, 0.65):
            part.blob((dx, 0.44, uz + 0.14), (0.2, 0.13, 0.11), "bread_crust", rings=4, sides=7)
        # Door tools: two plump flour sacks on a duckboard + long wooden baker's peel leaning on the wall!
        part.box((tx + 0.22, -0.32, 0.04), (0.92, 0.52, 0.08), "stall_wood")
        for dx, h in ((tx + 0.02, 0.64), (tx + 0.44, 0.54)):
            part.blob((dx, -0.32, 0.08 + h * 0.46), (0.22, 0.19, h * 0.52), "cream", bumps=0.12, freq=2.5, seed=int(dx * 10), rings=5, sides=8)
            part.tube([(dx, -0.32, 0.08 + h * 0.88), (dx, -0.32, 0.08 + h)], [0.06, 0.11], "canvas_cream", 7)
        part.tube([(tx - 0.26, -0.22, 0.04), (tx - 0.18, -0.06, 1.95)], 0.022, "oak_worn", 6)
        part.box((tx - 0.18, -0.07, 1.96), (0.28, 0.03, 0.36), "stall_pale")

    elif kind == "pawnshop":
        # Eclectic curiosities: brass clock, copper kettle, framed portrait, stacked books, porcelain vase & lute!
        part.box((-1.15, sy, sz + 0.24), (0.26, 0.18, 0.48), "stall_wood")
        part.tube([(-1.15, sy - 0.08, sz + 0.34), (-1.15, sy - 0.1, sz + 0.34)], 0.09, "cream", 10)
        part.blob((-0.55, sy, sz + 0.18), (0.16, 0.16, 0.15), "copper_worn", rings=5, sides=8)
        part.box((0.05, sy + 0.04, sz + 0.32), (0.48, 0.05, 0.62), "collar")
        part.box((0.05, sy + 0.02, sz + 0.32), (0.38, 0.04, 0.52), "canvas_slate")
        part.tube([(0.65, sy, sz), (0.65, sy, sz + 0.22), (0.65, sy, sz + 0.44)], [0.08, 0.15, 0.07], "glaze", 9)
        for k, m in enumerate(("canvas_wine", "canvas_slate", "canvas_moss")):
            part.box((1.15, sy, sz + 0.06 + k * 0.09), (0.34 - k * 0.03, 0.24, 0.08), m)
        for dx, m in ((-0.8, "brass"), (0.0, "coral"), (0.75, "cream")):
            part.tube([(dx, 0.44, uz), (dx, 0.44, uz + 0.32)], [0.09, 0.12], m, 8)
        # Door tools: iron-strapped wooden chest + brass birdcage resting on it!
        part.box((tx + 0.22, -0.32, 0.28), (0.86, 0.48, 0.52), "stall_wood")
        for s in (-1, 1):
            part.box((tx + 0.22 + s * 0.3, -0.32, 0.28), (0.06, 0.5, 0.54), "iron")
        part.box((tx + 0.22, -0.57, 0.34), (0.12, 0.04, 0.12), "brass")
        part.tube([(tx + 0.45, -0.3, 0.54), (tx + 0.45, -0.3, 0.92)], [0.14, 0.12], "brass", 7, caps=False)

    elif kind == "tearoom":
        # Warm ceramic teapots, stacked cups, colored tea tins & lower cafe curtain across the window!
        part.box((0.0, 0.14, sz + 0.22), (2.75, 0.02, 0.44), "canvas_cream")
        part.tube([(-1.38, 0.13, sz + 0.45), (1.38, 0.13, sz + 0.45)], 0.014, "brass", 6)
        for dx, m in ((-1.05, "glaze"), (-0.52, "coral"), (0.08, "canvas_slate"), (0.64, "glaze"), (1.12, "copper_worn")):
            part.blob((dx, sy + 0.06, sz + 0.58), (0.12, 0.12, 0.11), m, rings=5, sides=8)
            part.tube([(dx, sy + 0.06, sz + 0.68), (dx, sy + 0.06, sz + 0.74)], 0.04, "brass", 6)
        for dx, m in ((-0.9, "glaze"), (-0.3, "coral"), (0.3, "canvas_gold"), (0.9, "canvas_red")):
            part.box((dx, 0.44, uz + 0.16), (0.24, 0.2, 0.32), m)
            part.box((dx, 0.44, uz + 0.33), (0.26, 0.22, 0.04), "brass")
        # Door tools: small round tea table/stool + potted green herb + stacked wooden tea chests!
        stalls.stool(part, tx - 0.04, -0.34, 0.0, h=0.56, turn=0.3)
        part.blob((tx - 0.04, -0.34, 0.66), (0.1, 0.1, 0.09), "glaze", rings=5, sides=8)
        part.box((tx + 0.52, -0.3, 0.24), (0.48, 0.44, 0.48), "stall_pale")
        part.tube([(tx + 0.52, -0.3, 0.48), (tx + 0.52, -0.3, 0.72)], [0.12, 0.16], "coral", 8)
        part.blob((tx + 0.52, -0.3, 0.84), (0.2, 0.18, 0.16), "greens", bumps=0.35, freq=3, seed=7, rings=4, sides=6, smooth=False)

    elif kind == "lamps":
        # Rows of hanging & standing brass lanterns, glowing amber globes and copper reflectors!
        for dx, h, glow in ((-1.18, 0.38, True), (-0.65, 0.48, False), (-0.1, 0.56, True), (0.48, 0.42, True), (1.06, 0.5, False)):
            part.tube([(dx, sy, sz), (dx, sy, sz + 0.12)], [0.12, 0.09], "brass", 8, smooth=False)
            part.tube([(dx, sy, sz + 0.12), (dx, sy, sz + h - 0.1)], [0.095, 0.08], "amber" if glow else "glass_amber", 8)
            part.tube([(dx, sy, sz + h - 0.1), (dx, sy, sz + h)], [0.13, 0.03], "copper_worn", 8, smooth=False)
        for dx in (-0.85, 0.0, 0.85):
            part.tube([(dx, 0.36, uz + 0.42), (dx, 0.36, uz + 0.14)], 0.015, "brass", 5)
            part.tube([(dx, 0.36, uz + 0.14), (dx, 0.36, uz - 0.14)], [0.11, 0.08], "amber", 6, smooth=False)
            part.tube([(dx, 0.36, uz + 0.22), (dx, 0.36, uz + 0.14)], [0.04, 0.15], "iron", 6, smooth=False)
        part.emit((0.0, 0.2, uz), radius=2.6, power=0.85, facing=(0, -1, 0))
        # Door tools: lamplighter's short wooden ladder leaning against wall + copper oil can & crate of glass globes!
        for sx in (-0.18, 0.18):
            part.beam((tx + sx, -0.44, 0.02), (tx + sx, -0.06, 1.95), 0.045, "stall_wood")
        for r in range(6):
            t = (r + 0.5) / 6
            part.beam((tx - 0.18, -0.44 + t * 0.38, 0.15 + t * 1.7), (tx + 0.18, -0.44 + t * 0.38, 0.15 + t * 1.7), 0.03, "oak_worn")
        part.tube([(tx + 0.52, -0.3, 0.0), (tx + 0.52, -0.3, 0.36), (tx + 0.52, -0.3, 0.48)], [0.14, 0.12, 0.04], "copper_worn", 8)

    elif kind == "pottery":
        # Ground-floor ceramic display: amphorae, glazed platters, kiln-stacked pots & clay barrel by door!
        for dx, r, h, m in ((-1.05, 0.16, 0.46, "coral"), (-0.52, 0.2, 0.54, "glaze"), (0.12, 0.15, 0.38, "canvas_cream"), (0.68, 0.19, 0.52, "coral"), (1.18, 0.14, 0.4, "cream")):
            part.tube([(dx, sy, sz), (dx, sy, sz + h * 0.45), (dx, sy, sz + h * 0.85), (dx, sy, sz + h)], [r * 0.6, r, r * 0.55, r * 0.72], m, 9)
        for dx, m in ((-0.7, "cream"), (0.0, "coral"), (0.7, "glaze")):
            part.tube([(dx, 0.44, uz), (dx, 0.44, uz + 0.3)], [0.12, 0.15], m, 8)
        stalls.barrel(part, tx + 0.1, -0.32, r=0.28, h=0.72, lid=False)
        for k, (px, py, m) in enumerate(((tx + 0.58, -0.28, "coral"), (tx + 0.82, -0.36, "glaze"))):
            part.tube([(px, py, 0.0), (px, py, 0.24), (px, py, 0.44)], [0.11, 0.16, 0.1], m, 9)

    elif kind == "home":
        # Residential cozy parlor window: draped curtain, potted fern on the sill, milk jugs & broom by the door!
        for s in (-1, 1):
            part.box((s * 0.95, 0.22, sz + 0.65), (0.36, 0.04, 1.3), "canvas_cream")
        part.tube([(0.0, sy, sz), (0.0, sy, sz + 0.2)], [0.1, 0.14], "coral", 8)
        part.blob((0.0, sy, sz + 0.32), (0.22, 0.18, 0.18), "greens", bumps=0.35, freq=3, seed=19, rings=4, sides=6, smooth=False)
        # Milk jug, clay pot and leaning birch broom by the home doorstep.
        part.tube([(tx - 0.1, -0.26, 0.0), (tx - 0.1, -0.26, 0.22), (tx - 0.1, -0.26, 0.36)], [0.09, 0.08, 0.05], "cream", 8)
        part.tube([(tx + 0.22, -0.24, 0.0), (tx + 0.22, -0.24, 0.24)], [0.12, 0.16], "coral", 8)
        part.blob((tx + 0.22, -0.24, 0.34), (0.18, 0.16, 0.15), "greens", bumps=0.3, freq=3, seed=21, rings=4, sides=6, smooth=False)
        part.tube([(tx + 0.52, -0.26, 0.28), (tx + 0.42, -0.06, 1.48)], 0.018, "oak_worn", 5)
        part.tube([(tx + 0.54, -0.28, 0.02), (tx + 0.52, -0.26, 0.32)], [0.13, 0.03], "stall_pale", 7)

    return part.build()


def shop_blind(color):
    """A sloped striped or solid canvas shopfront sun-blind (3.8 m wide) tucked under the fascia cornice, with iron arms."""
    part = Part(f"market_street_blind_{color}")
    w = 3.8
    part.box((0.0, -0.18, 3.82), (w + 0.2, 0.24, 0.22), "stall_frame")
    mats = [f"canvas_{color}", "canvas_cream"] if color in ("red", "gold", "moss") else [f"canvas_{color}"]
    stalls.canvas_awning(part, -w / 2, w / 2, (-0.22, 3.82), (-1.18, 2.98), 0.24, mats, hash(color) & 0xFF, scallop=0.09, sag=0.04, stripe=0.38)
    for s in (-1, 1):
        part.beam((s * (w / 2 - 0.08), -0.04, 2.4), (s * (w / 2 - 0.08), -1.14, 2.98), 0.03, "iron")
    return part.build()


def upper_boxes():
    """Two flower/herb window boxes on iron brackets, spaced for upper-floor windows."""
    part = Part("market_street_upper_boxes")
    window_box(part, 0.0, 0.0, 1.3, seed=11)
    return part.build()


def upper_washing():
    """An upper-floor washing line stretched between two iron wall arms."""
    part = Part("market_street_upper_washing")
    washing_line(part, -1.85, 1.85, 0.0, seed=17)
    return part.build()


def upper_hoist():
    """A projecting upper-floor loft hoist beam with pulley wheel and hanging rope."""
    part = Part("market_street_upper_hoist")
    hoist_beam(part, 0.0, 0.0)
    return part.build()


def upper_cage():
    """A hanging brass birdcage on a wrought wall bracket."""
    part = Part("market_street_upper_cage")
    birdcage(part, 0.0, 0.0, side=1)
    return part.build()


def facade_lamp():
    """A standalone wrought-iron facade wall lantern with baked warm light."""
    part = Part("market_street_facade_lamp")
    wall_lantern(part, 0.0, 0.0, out=0.58, emit_power=1.2)
    return part.build()


TRADES = ("glassblower", "valves", "chandler", "tailor", "bakery", "pawnshop", "tearoom", "lamps", "pottery", "home")
BLINDS = ("gold", "wine", "red", "moss", "slate")

MODELS = {
    **{f"market-street-trade-{k}": (lambda kind=k: trade_kit(kind)) for k in TRADES},
    **{f"market-street-blind-{c}": (lambda col=c: shop_blind(col)) for c in BLINDS},
    "market-street-upper-boxes": upper_boxes,
    "market-street-upper-washing": upper_washing,
    "market-street-upper-hoist": upper_hoist,
    "market-street-upper-cage": upper_cage,
    "market-street-facade-lamp": facade_lamp,
}
