"""Small figures with natural bodies. They are silhouettes, so shape matters more than detail."""

import math
from functools import lru_cache

import bpy
import numpy as np
from mesh import Mesh, place, vec


def _limb(points, radii):
    return [(np.asarray(a, float), np.asarray(b, float), ra, rb) for a, b, ra, rb in zip(points, points[1:], radii, radii[1:])]


POSES = {
    # Hips height, lean, knees and feet, then elbows and hands, for the left (-x) and right side. The figure faces +Y.
    "stand": dict(hip=0.93, lean=0.0, legs=[((-0.1, 0.02, 0.5), (-0.11, -0.02, 0.06)), ((0.1, 0.06, 0.5), (0.14, 0.04, 0.06))], arms=[((-0.27, -0.04, 1.14), (-0.24, 0.08, 0.9)), ((0.26, -0.05, 1.14), (0.18, 0.12, 0.98))]),
    "walk": dict(hip=0.92, lean=0.05, legs=[((-0.09, 0.2, 0.52), (-0.09, 0.32, 0.08)), ((0.1, 0.02, 0.48), (0.1, -0.34, 0.14))], arms=[((-0.27, -0.12, 1.15), (-0.25, 0.0, 0.93)), ((0.27, 0.08, 1.14), (0.22, 0.26, 1.0))]),
    "rail": dict(hip=0.93, lean=0.2, legs=[((-0.1, 0.02, 0.5), (-0.11, -0.06, 0.06)), ((0.1, 0.1, 0.52), (0.1, 0.06, 0.06))], arms=[((-0.26, 0.24, 1.18), (-0.16, 0.42, 1.08)), ((0.26, 0.24, 1.18), (0.12, 0.44, 1.08))]),
    "strap": dict(hip=0.93, lean=0.03, legs=[((-0.12, 0.03, 0.5), (-0.15, 0.0, 0.06)), ((0.12, 0.03, 0.5), (0.16, 0.0, 0.06))], arms=[((-0.27, -0.03, 1.14), (-0.22, 0.12, 0.96)), ((0.3, 0.1, 1.62), (0.2, 0.16, 1.9))]),
    "read": dict(hip=0.93, lean=0.02, legs=[((-0.1, 0.02, 0.5), (-0.12, 0.0, 0.06)), ((0.1, 0.04, 0.5), (0.13, 0.02, 0.06))], arms=[((-0.26, 0.05, 1.14), (-0.1, 0.28, 1.2)), ((0.26, 0.05, 1.14), (0.08, 0.28, 1.2))]),
    "sit": dict(hip=0.5, lean=0.06, legs=[((-0.12, 0.42, 0.5), (-0.13, 0.4, 0.06)), ((0.12, 0.42, 0.5), (0.14, 0.46, 0.06))], arms=[((-0.27, 0.05, 0.74), (-0.14, 0.26, 0.62)), ((0.27, 0.05, 0.74), (0.12, 0.28, 0.62))]),
    "bathe": dict(hip=-0.45, lean=-0.1, legs=[], arms=[((-0.3, 0.1, -0.2), (-0.35, 0.2, -0.3)), ((0.32, 0.0, -0.18), (0.5, -0.08, 0.02))]),
}


@lru_cache(None)
def figure(pose="stand", seed=0, height=1.72, fine=0.016):
    """A clothed figure as a bpy mesh, with its feet on the origin."""
    rng = np.random.default_rng(seed + 7)
    p = POSES[pose]
    hip = vec(0, 0, p["hip"])
    lean = p["lean"]
    chest = hip + vec(0, math.sin(lean) * 0.36, math.cos(lean) * 0.36)
    neck = hip + vec(0, math.sin(lean) * 0.52, math.cos(lean) * 0.52)
    head = neck + vec(0, 0.035, 0.175)
    bare = pose == "bathe"
    coat = not bare and rng.random() < 0.55
    bulk = rng.uniform(0.92, 1.12)
    body, skin, hair, legs = [], [], [], []
    body += _limb([hip, hip + (chest - hip) * 0.4, chest], [0.145 * bulk, 0.13 * bulk, 0.155 * bulk])
    shoulders = []
    for s, (elbow, hand) in zip((-1, 1), p["arms"]):
        sh = chest + vec(s * 0.175, 0, 0.09)
        shoulders.append(sh)
        (skin if bare else body).extend(_limb([sh, vec(*elbow), vec(*hand)], [0.062 * bulk, 0.048 * bulk, 0.034]))
        skin.append((vec(*hand), vec(*hand) + vec(0, 0.05, -0.03), 0.036, 0.026))
    body += _limb([shoulders[0], chest + vec(0, 0, 0.13), shoulders[1]], [0.066 * bulk, 0.085 * bulk, 0.066 * bulk])
    skin += _limb([neck - vec(0, 0, 0.03), head - vec(0, 0.02, 0.04)], [0.055, 0.055])
    skin += [(head + vec(0, 0.018, -0.035), head + vec(0, 0.0, 0.03), 0.072, 0.09)]
    hair += [(head + vec(0, -0.022, 0.035), head + vec(0, 0.012, 0.055), 0.103, 0.09)]
    style = rng.integers(0, 4)
    if style == 0:
        hair += [(head + vec(0, -0.05, 0.02), head + vec(0, -0.07, -0.16), 0.085, 0.06)]
    elif style == 1:
        hair += [(head + vec(0, -0.1, 0.09), head + vec(0, -0.11, 0.1), 0.055, 0.05)]
    elif style == 2 and not bare:
        hair += [(head + vec(0, 0.02, 0.09), head + vec(0, 0.1, 0.075), 0.1, 0.05), (head + vec(0, -0.02, 0.1), head + vec(0, 0.0, 0.1), 0.1, 0.1)]
    for s, (knee, foot) in zip((-1, 1), p["legs"]):
        legs += _limb([hip + vec(s * 0.085, 0, -0.03), vec(*knee), vec(*foot)], [0.095 * bulk, 0.064, 0.046])
        legs.append((vec(*foot) - vec(0, 0.02, 0.02), vec(*foot) + vec(s * 0.02, 0.16, -0.025), 0.045, 0.036))
    if coat and pose != "sit":
        hem = hip + vec(0, -0.02, -0.34)
        body += [(hip, hem + vec(-0.06, 0, 0), 0.155, 0.15), (hip, hem + vec(0.06, 0, 0), 0.155, 0.15)]
    if not bare and rng.random() < 0.35:
        body += [(chest + vec(0, -0.17, 0.02), hip + vec(0, -0.18, 0.12), 0.1, 0.11)]
    cloth = [str(rng.choice(["cloth_dark", "cloth_dark", "cloth_blue", "cloth_tan", "cloth_rust"])), "cloth_dark"]
    joined = _fuse([(body, "skin" if bare else cloth[0]), (legs, cloth[1]), (skin, "skin"), (hair, "hair")], fine)
    joined.name = f"figure_{pose}{seed}"
    k = height / 1.72
    joined.transform(place(scale=k))
    return joined


def _fuse(groups, voxel):
    """Turn capsules into one smooth body and color it by the nearest capsule."""
    from materials import material

    m = Mesh("raw")
    for capsules, _ in groups:
        for a, b, ra, rb in capsules:
            m.ball(a, ra, "cloth_dark", 12, 8)
            m.ball(b, rb, "cloth_dark", 12, 8)
            if np.linalg.norm(b - a) > 1e-3:
                m.tube([a, b], [ra, rb], "cloth_dark", 12)
    obj = m.build()
    r = obj.modifiers.new("fuse", "REMESH")
    r.mode, r.voxel_size = "VOXEL", voxel
    s = obj.modifiers.new("smooth", "SMOOTH")
    s.iterations = 4
    mesh = bpy.data.meshes.new_from_object(obj.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    raw = obj.data
    bpy.data.objects.remove(obj)
    bpy.data.meshes.remove(raw)
    n = len(mesh.polygons)
    c = np.zeros(n * 3)
    mesh.polygons.foreach_get("center", c)
    c = c.reshape(-1, 3)
    near, index = np.full(n, 9.0), np.zeros(n, int)
    mesh.materials.clear()
    for k, (capsules, mat) in enumerate(groups):
        mesh.materials.append(material(mat))
        for a, b, ra, rb in capsules:
            ab = b - a
            t = np.clip(((c - a) @ ab) / max(1e-9, ab @ ab), 0, 1)
            d = np.linalg.norm(c - a - t[:, None] * ab, axis=1) - (ra + (rb - ra) * t)
            hit = d < near
            near[hit], index[hit] = d[hit], k
    mesh.polygons.foreach_set("material_index", index)
    mesh.polygons.foreach_set("use_smooth", np.ones(n, bool))
    return mesh
