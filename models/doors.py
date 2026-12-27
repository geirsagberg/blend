"""Street joinery. The threshold is at z = 0 and the wall faces -Y."""

from kit import PALETTE, Part, rounded_path

PALETTE.update(door_red="#934338", door_green="#386959", door_tar="#48474a", door_blue="#58758a", door_gray="#897f70")
FINISH = ("door_red", "door_green", "door_tar", "door_blue", "door_gray")


def entrance(part, x, z, w, h, kind, lit=True, variant=None):
    if variant is None:
        variant = round(17 * x + 11 * w) % len(FINISH)
    paint = FINISH[variant]

    def box(a, b, out, width, height, depth, mat):
        part.box((x + a, -out, z + b), (width, depth, height), mat)

    # A deep rebate, with the bottom stone let into the paving.
    box(0, h / 2, -0.09, w, h, 0.24, "iron")
    box(0, 0.035, 0.13, w + 0.38, 0.17, 0.44, "stone_dark")
    box(0, 0.123, 0.22, w - 0.06, 0.012, 0.12, "oak_worn")
    for s in (-1, 1):
        box(s * (w / 2 + 0.08), h / 2, 0.035, 0.16, h, 0.26, "stone_dark")
        box(s * (w / 2 - 0.02), h / 2, 0.09, 0.055, h, 0.09, "iron")
    box(0, h + 0.1, 0.06, w + 0.5, 0.2, 0.32, "stone_dark")
    box(0, h + 0.21, 0.1, w + 0.58, 0.04, 0.37, "iron")

    def pull(a, b):
        box(a, b, 0.102, 0.105, 0.34, 0.03, "iron")
        path = [(x + a, -out, z + b + dz) for out, dz in [(0.11, -0.12), (0.19, -0.12), (0.19, 0.12), (0.11, 0.12)]]
        part.tube(rounded_path(path, 0.035, 3), 0.018, "brass", 8)

    if kind == "shutter":
        box(0, h - 0.09, 0.11, w + 0.22, 0.32, 0.32, "zinc")
        for i in range(20):
            box(0, 0.12 + (i + 0.5) * (h - 0.27) / 20, 0.055, w - 0.08, (h - 0.27) / 20 - 0.009, 0.058, "zinc")
        box(0, 0.19, 0.09, w - 0.08, 0.12, 0.05, "iron")
        pull(0, 0.49)
        return

    home = kind == "home"
    top = h - 0.4 if home else h
    if home:
        box(0, h - 0.2, 0.04, w - 0.08, 0.36, 0.025, "amber" if lit else "night")
        for i in range(-1, 2):
            part.beam((x, -0.072, z + top), (x + i * w * 0.34, -0.072, z + h), 0.028, "iron")
        box(0, top, 0.085, w, 0.08, 0.1, "iron")

    for s in ([1] if home else [-1, 1]):
        width = w - 0.1 if home else w / 2 - 0.06
        a = 0 if home else s * w / 4
        box(a, top / 2 + 0.06, 0.05, width, top - 0.13, 0.05, paint)
        # Raised panels, with a narrow bead catching the light inside each rail.
        for low, high in [(0.23, top * 0.43), (top * 0.43 + 0.12, top - 0.12)]:
            single = variant == 2 or (variant in (1, 4) and low < 0.3)
            panel = width * (0.82 if single else 0.38)
            for dx in ([0] if single else [-1, 1]):
                mid = a + dx * width * 0.22
                box(mid, (low + high) / 2, 0.078, panel, high - low, 0.014, "oak_worn")
                box(mid, (low + high) / 2, 0.087, panel - 0.035, high - low - 0.035, 0.02, paint)
        box(a, 0.18, 0.083, width, 0.105, 0.02, "brass" if home else "iron")
        hinge = -1 if home else s
        for b in (0.34, top - 0.21):
            box(a + hinge * width * 0.34, b, 0.103, width * 0.33, 0.065, 0.022, "iron")
            pin = x + a + hinge * width / 2
            part.tube([(pin, -0.11, z + b - 0.08), (pin, -0.11, z + b + 0.08)], 0.025, "brass", 6)
        if variant in (1, 3):
            box(a + hinge * width * 0.32, 0.46, 0.104, 0.24, 0.14, 0.012, "zinc")
            for dx in (-0.09, 0.09):
                for dz in (-0.045, 0.045):
                    box(a + hinge * width * 0.32 + dx, 0.46 + dz, 0.114, 0.018, 0.018, 0.01, "iron")
        if home and variant in (0, 4):
            bell = w / 2 + 0.08
            box(bell, 1.36, 0.17, 0.095, 0.22, 0.024, "brass")
            part.tube([(x + bell, -0.18, z + 1.36), (x + bell, -0.217, z + 1.36)], 0.032, "iron", 10)
        pull(a - hinge * (width / 2 - 0.105), min(1.12, top * 0.54))


def model(kind, w, h, variant=0):
    part = Part("entry_" + kind)
    entrance(part, 0, 0, w, h, kind, variant=variant)
    return part.build()


MODELS = {"entry-shutter": lambda: model("shutter", 2.4, 2.9)}
for kind, w, h in [("home", 1.2, 2.62), ("works", 2.1, 2.75), ("cellar", 1.35, 1.25)]:
    for i in range(3):
        suffix = f"-{i}" if i else ""
        MODELS[f"entry-{kind}{suffix}"] = lambda k=kind, a=w, b=h, v=i: model(k, a, b, v)
