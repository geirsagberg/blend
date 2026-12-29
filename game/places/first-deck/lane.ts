// The lane of the theater's trades: puppet makers and a scenery workshop on the west side, and a rope walk along the railway.
import { Matrix4, Vector3 } from "three";
import type { Tools } from "../../world/city";
import { ladders } from "../../world/ladders";
import { AMBER, ESTUARY, MOSS, PALE, boxAt } from "../../world/place";
import { DECK, type Hole, type Kit, type Plane, at, bar, inPlane, round, slab } from "./kit";
import { KERB, LANE } from "./middle";

/** The workshop: its walls, its eaves, and the big door by z. */
export const SHOP = { x0: -12.9, x1: -4.6, z0: -1.6, z1: 19.6, eaves: 48.4, ridge: 3, door: [6.2, 11.2], loft: 45.6 };
/** The gallery on its seaward gable, and the ladder from there to the roof. */
export const GALLERY = 44.4, LADDER = -5.6;
/** The rope walk: its posts and its back wall by x, its ends by z, and the height of the roof at both sides. */
export const WALK = { x0: 7.1, x1: 10.9, z0: 1, z1: 31, front: 43.7, back: 43.35 };
/** The hoist beam over the big door. */
const HOIST = { y: 49.6, z: 8.7 };

export function layLane(tools: Tools, { steel, rail, wall, glazing, sloping, stairs }: Kit) {
  const { build, trim, solid, hold, light, put, gather, stroll, mark, marks } = tools;
  const block = (surface: string, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) => build(surface, slab(x0, x1, z0, z1, y1, y1 - y0));
  const dress = (surface: string, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) => trim(surface, slab(x0, x1, z0, z1, y1, y1 - y0));
  const timber = (a: Vector3, b: Vector3, thick: number, deep = thick) => build("harbor_timber", bar("harbor_timber", a, b, thick, deep));

  // ---------------------------------------------------------------- the puppet makers
  const FRONT = -4.4, BACK = -11;
  [3.7, 4.3, 3.9, 4.5].forEach((high, i) => {
    const z1 = 33.7 - 3.4 * i, z0 = z1 - 3.4, top = DECK + high;
    const plane: Plane = { axis: "z", line: FRONT - 0.15, thick: 0.3 };
    const door: Hole = [z0 + 0.35, z0 + 1.3, DECK, 42.15], show: Hole = [z0 + 1.6, z1 - 0.25, 40.8, 42.65];
    block("brick", BACK, -5.6, DECK, top, z0 + 0.01, z1 - 0.01);
    wall("brick", plane, z0, z1, DECK, top, [door, show]);
    // A wall at both ends closes the shop window toward the neighbors and the street.
    for (const z of [z0, z1 - 0.2]) block("brick", -5.6, FRONT - 0.3, DECK, top, z, z + 0.2);
    // The door, with a step worn hollow, and the shop window with what is for sale.
    build("deck_green", inPlane({ ...plane, line: FRONT - 0.2, thick: 0.1 }, door[0], door[1], DECK, 42.15));
    for (const y of [40.5, 41.3]) trim("deck_green", inPlane({ ...plane, line: FRONT - 0.13, thick: 0.05 }, door[0] + 0.12, door[1] - 0.12, y, y + 0.62));
    trim("brass", boxAt(FRONT - 0.09, 41.12, door[1] - 0.16, 0.08, 0.1, 0.06));
    trim("concrete", inPlane({ ...plane, line: FRONT, thick: 0.1 }, door[0] - 0.12, door[1] + 0.12, 42.15, 42.4));
    glazing({ ...plane, line: FRONT - 0.06, thick: 0.18 }, show, "deck_green");
    dress("limestone", FRONT - 0.3, FRONT + 0.14, 40.66, 40.8, show[0] - 0.1, show[1] + 0.1);
    dress("coach_panel", -5.62, -5.56, DECK, 43, show[0], show[1]);
    dress("pine_board", -5.6, FRONT - 0.3, 40.72, 40.8, show[0], show[1]);
    dress("ink", -5.6, FRONT - 0.3, 42.66, 42.7, show[0], show[1]);
    [0.32, 0.86, 1.32].forEach((along, k) => put(["marionette", "marionette-red", "marionette-blue"][(i + k) % 3], { x: -4.98 - 0.16 * (k % 2), y: 41.05 + 0.12 * ((i + k) % 3), z: show[0] + along * ((show[1] - show[0]) / 1.65), turn: Math.PI / 2 }));
    light(-4.9, 42.4, (show[0] + show[1]) / 2, 5, AMBER, 0.9);
    trim("lamp", boxAt(-5.3, 42.62, (show[0] + show[1]) / 2, 0.16, 0.12, 0.5));
    // The sign, and an awning of old canvas on two iron stays.
    build("deck_green", slab(FRONT, FRONT + 0.14, z0 + 0.2, z1 - 0.2, 43.45, 0.55));
    for (const [y0, y1] of [[42.88, 42.95], [43.4, 43.47]]) dress("pine_board", FRONT, FRONT + 0.18, y0, y1, z0 + 0.16, z1 - 0.16);
    const awning = sloping("linen", at(FRONT, 42.84, (z0 + z1) / 2), at(FRONT + 1.15, 42.45, (z0 + z1) / 2), 3.1, 0.05);
    build("linen", awning);
    dress("linen", FRONT + 1.12, FRONT + 1.17, 42.2, 42.45, z0 + 0.15, z1 - 0.15);
    for (const z of [z0 + 0.22, z1 - 0.22]) trim("steel", bar("steel", at(FRONT, 41.9, z), at(FRONT + 1.12, 42.36, z), 0.035));
    // A parapet under pale stones, and a chimney on every other roof.
    block("concrete", BACK - 0.15, FRONT + 0.22, top, top + 0.24, z0, z1);
    dress("felt", BACK + 0.3, FRONT - 0.25, top + 0.2, top + 0.26, z0 + 0.25, z1 - 0.25);
    if (i % 2) block("brick", -10.4, -9.6, top, top + 1.5, z0 + 0.5, z0 + 1.3), dress("clay", -10.15, -9.85, top + 1.5, top + 1.95, z0 + 0.75, z0 + 1.05);
    for (const [z, wide] of [[z0 + 0.3, 0.5], [z1 - 0.8, 0.9]]) mark(MOSS, FRONT + 0.01, DECK + 0.1, z, wide, 0.2, Math.PI / 2);
  });
  // A workbench in the sun, with a leg on its way to becoming one.
  table(-3.3, 30.4, 0.7, 2.1);
  trim("pine_board", boxAt(-3.3, 40.95, 30.0, 0.09, 0.09, 0.5), boxAt(-3.15, 40.95, 30.9, 0.1, 0.08, 0.34), boxAt(-3.45, 40.93, 31.1, 0.24, 0.06, 0.16));
  for (const [z, high, lean] of [[32.4, 1.7, 0.35], [32.7, 1.3, 0.28]]) build("pine_board", bar("pine_board", at(-4.4 + lean + 0.06, DECK, z), at(-4.34, DECK + high, z), 0.22, 0.05));
  put("bench", { x: -3.8, y: DECK, z: 25.4, turn: Math.PI / 2 });
  function table(x: number, z: number, wide: number, long: number) {
    build("stall_wood", boxAt(x, 40.86, z, wide, 0.1, long));
    for (const dx of [-1, 1]) for (const dz of [-1, 1]) trim("stall_wood", boxAt(x + dx * (wide / 2 - 0.1), 40.77, z + dz * (long / 2 - 0.2), 0.11, 0.77, 0.11));
    solid.push(boxAt(x, 40.77, z, wide - 0.1, 0.77, long - 0.2, "wood"));
    trim("stall_wood", boxAt(x, 40.3, z, 0.1, 0.1, long - 0.4));
  }

  // ---------------------------------------------------------------- the scenery workshop
  const { x0, x1, z0, z1, eaves, ridge, door, loft } = SHOP;
  const BAYS = 9, bay = (z1 - z0) / BAYS, mid = (x0 + x1) / 2;
  const front: Plane = { axis: "z", line: x1 - 0.2, thick: 0.4 }, back: Plane = { axis: "z", line: x0 + 0.2, thick: 0.4 };
  const tall: Hole[] = [], high: Hole[] = [];
  for (let i = 0; i < BAYS; i++) {
    const [a, b] = [z0 + bay * (i + 0.18), z0 + bay * (i + 0.82)];
    high.push([a, b, 46, 47.7]);
    if ((a + b) / 2 < door[0] - 1.2 || (a + b) / 2 > door[1] + 1.2) tall.push([a, b, 41, 43.7]);
  }
  wall("brick", front, z0, z1, DECK, loft, [...tall, [door[0], door[1], DECK, 45.5]]);
  wall("brick", front, z0, z1, loft, eaves, high);
  wall("brick", back, z0, z1, DECK, loft, tall);
  wall("brick", back, z0, z1, loft, eaves, high);
  for (const plane of [front, back]) {
    const out = plane === front ? 1 : -1, face = plane.line + out * 0.2;
    const outside: Plane = { ...plane, line: face, thick: 0.36 };
    for (const hole of tall) glazing(plane, hole, "deck_green");
    for (const hole of high) glazing(plane, hole, "deck_green", true);
    for (const [a, b, sill, head] of [...tall, ...high]) trim("concrete", inPlane(outside, a - 0.1, b + 0.1, sill - 0.18, sill), inPlane({ ...outside, thick: 0.16 }, a - 0.12, b + 0.12, head, head + 0.24));
    // Pilasters stand between the bays, under a course of stone at the loft and one at the eaves.
    for (let i = 0; i <= BAYS; i++) {
      const z = Math.min(Math.max(z0 + bay * i, z0 + 0.3), z1 - 0.3);
      if (out > 0 && z > door[0] - 0.2 && z < door[1] + 0.2) block("brick", face, face + 0.28, 45.9, eaves, z - 0.28, z + 0.28);
      else build("brick", inPlane({ ...plane, line: face + out * 0.14, thick: 0.28 }, z - 0.28, z + 0.28, DECK, eaves));
      if (out < 0 || z < door[0] - 0.2 || z > door[1] + 0.2) trim("concrete", inPlane({ ...plane, line: face + out * 0.18, thick: 0.36 }, z - 0.33, z + 0.33, DECK, DECK + 0.55));
    }
    build("concrete", inPlane({ ...plane, line: face + out * 0.12, thick: 0.4 }, z0, z1, 44.85, 45.15), inPlane({ ...plane, line: face + out * 0.14, thick: 0.44 }, z0, z1, eaves - 0.35, eaves));
  }
  // The big door has run back along its rail.
  for (const y of [45.62]) steel(at(x1 + 0.36, y, door[0] - 5.1), at(x1 + 0.36, y, door[1]), 0.14, 0.2);
  const leaf: Plane = { axis: "z", line: x1 + 0.38, thick: 0.1 }, [d0, d1] = [door[0] - 4.9, door[0] - 0.05];
  build("deck_green", inPlane(leaf, d0, d1, DECK + 0.06, 45.5));
  for (let i = 1; i < 14; i++) trim("steel", inPlane({ ...leaf, line: x1 + 0.432, thick: 0.01 }, d0 + (i * (d1 - d0)) / 14 - 0.012, d0 + (i * (d1 - d0)) / 14 + 0.012, DECK + 0.06, 45.5));
  for (const y of [40.2, 42.75, 45.2]) trim("deck_green", inPlane({ ...leaf, line: x1 + 0.46, thick: 0.08 }, d0, d1, y, y + 0.24));
  for (const [low, top] of [[40.44, 42.75], [42.99, 45.2]]) trim("deck_green", bar("deck_green", at(x1 + 0.46, low, d1 - 0.2), at(x1 + 0.46, top, d0 + 0.2), 0.07, 0.22));
  trim("concrete", slab(x1 - 0.45, x1 + 0.1, door[0], door[1], DECK + 0.05, 0.05));
  build("concrete", inPlane({ ...front, thick: 0.5 }, door[0] - 0.3, door[1] + 0.3, 45.5, 45.85));

  // The gables, the loft and the roof.
  const seaward: Plane = { axis: "x", line: z0 + 0.2, thick: 0.4 }, inland: Plane = { axis: "x", line: z1 - 0.2, thick: 0.4 };
  const wicket: Hole = [mid + 0.4, mid + 1.4, DECK, 42.1];
  wall("brick", seaward, x0 + 0.4, x1 - 0.4, DECK, eaves, [wicket]);
  wall("brick", inland, x0 + 0.4, x1 - 0.4, DECK, eaves, []);
  trim("concrete", inPlane({ ...seaward, line: z0, thick: 0.12 }, wicket[0] - 0.15, wicket[1] + 0.15, 42.1, 42.35));
  block("stall_wood", x0 + 0.4, x1 - 0.4, loft, loft + 0.2, z0 + 0.4, z1 - 0.4);
  for (let i = 0; i < 6; i++) timber(at(x0 + 0.4, loft - 0.17, z0 + 2 + i * 3.45), at(x1 - 0.4, loft - 0.17, z0 + 2 + i * 3.45), 0.24, 0.34);
  const TEETH = 3, tooth = (z1 - z0) / TEETH, LEAN = 0.8;
  for (let i = 0; i < TEETH; i++) {
    // The glass of each tooth looks inland, away from the sun, and the zinc slopes down toward the sea.
    const foot = z1 - tooth * i, peak = foot - LEAN, end = foot - tooth, top = eaves + ridge;
    build("corrugated", sloping("corrugated", at(mid, top + 0.1, peak + 0.12), at(mid, eaves + 0.1, end - 0.05), x1 - x0 + 0.5, 0.14));
    solid.push(sloping("steel", at(mid, eaves, foot), at(mid, top, peak), x1 - x0 - 0.2, 0.3));
    trim("roof_glass", sloping("roof_glass", at(mid, eaves + 0.02, foot), at(mid, top + 0.02, peak), x1 - x0 - 0.6, 0.06));
    for (let k = 0; k <= 8; k++) trim("deck_green", sloping("deck_green", at(x0 + 0.35 + ((x1 - x0 - 0.7) * k) / 8, eaves + 0.08, foot), at(x0 + 0.35 + ((x1 - x0 - 0.7) * k) / 8, top + 0.08, peak), 0.09, 0.16));
    for (const s of [0, 1]) {
      const [xa, xb] = s ? [x1 - 0.4, x1] : [x0, x0 + 0.4], x = (xa + xb) / 2;
      // Brick closes the side of each tooth: upright courses, and one laid along the slope.
      for (let k = 0; k < 6; k++) {
        const low = eaves + (ridge * k) / 6, share = (k + 1) / 6;
        block("brick", xa, xb, low, low + ridge / 6, end + (peak - end) * share, foot - LEAN * share);
      }
      build("brick", sloping("brick", at(x, top, peak), at(x, eaves, end), 0.4, 0.46));
      trim("concrete", sloping("concrete", at(x, top + 0.16, peak + 0.1), at(x, eaves + 0.16, end), 0.56, 0.2), sloping("concrete", at(x, eaves + 0.16, foot), at(x, top + 0.2, peak), 0.56, 0.2));
    }
  }

  // The hoist over the big door: a high catch from the lane. A crate hangs from it.
  const reach = x1 + 4.6;
  build("deck_steel", bar("deck_steel", at(x1 - 1.4, HOIST.y, HOIST.z), at(reach, HOIST.y, HOIST.z), 0.3, 0.44));
  for (const s of [-1, 1]) trim("deck_steel", bar("deck_steel", at(x1 - 1.4, HOIST.y + s * 0.22, HOIST.z), at(reach, HOIST.y + s * 0.22, HOIST.z), 0.42, 0.05));
  steel(at(x1 - 0.1, HOIST.y - 1.9, HOIST.z), at(x1 + 2.2, HOIST.y - 0.2, HOIST.z), 0.16);
  hold(at(x1 + 0.4, HOIST.y - 0.3, HOIST.z), at(reach, HOIST.y - 0.3, HOIST.z));
  const drop = x1 + 3.6;
  build("steel", boxAt(drop, HOIST.y - 0.22, HOIST.z, 0.34, 0.4, 0.3), boxAt(drop, 46.35, HOIST.z, 0.24, 0.5, 0.2));
  for (const s of [-1, 1]) trim("steel", bar("steel", at(drop + s * 0.07, HOIST.y - 0.5, HOIST.z), at(drop + s * 0.07, 46.3, HOIST.z), 0.03), bar("steel", at(drop, 45.9, HOIST.z), at(drop + s * 0.42, 45.2, HOIST.z), 0.03));
  crate(drop, 44.3, HOIST.z, 0.9, 0.9, 0.9);
  // The hoist is worked from the lane, by a rope that runs over a block on the wall.
  trim("rope", bar("rope", at(drop, HOIST.y - 0.3, HOIST.z + 0.1), at(x1 + 0.5, 48, door[1] + 0.5), 0.035), bar("rope", at(x1 + 0.5, 48, door[1] + 0.5), at(x1 + 0.5, 41.1, door[1] + 0.5), 0.035));
  trim("steel", boxAt(x1 + 0.4, 48.1, door[1] + 0.5, 0.3, 0.25, 0.14), boxAt(x1 + 0.4, 41.2, door[1] + 0.5, 0.3, 0.1, 0.1));

  // Inside: benches, flats that lean on the back wall, and paint.
  dress("harbor_timber", x0 + 0.4, x1 - 0.4, DECK, DECK + 0.03, z0 + 0.4, z1 - 0.4);
  table(-9.2, 14.6, 1.1, 2.8);
  table(-8.6, 4.2, 1.1, 2.4);
  for (const [z, surface] of [[8.7, "teal_cloth"], [11.6, "linen"], [16.8, "coral"]] as const) flat(at(x0 + 1.5, DECK, z), at(x0 + 0.55, 44.2, z), 2.4, surface);
  crate(-6.2, DECK, 17.8, 1.2, 1, 1.2);
  crate(-11.4, DECK, 1.6, 1.4, 1.1, 1.2);
  for (const [x, z, surface] of [[-8.9, 14, "coral"], [-9.3, 15.3, "teal"], [-8.4, 3.7, "awning_gold"]] as const) trim("zinc", boxAt(x, 41.08, z, 0.22, 0.22, 0.22)), trim(surface, boxAt(x, 41.09, z, 0.18, 0.02, 0.18));
  for (const z of [4, 9.5, 15]) {
    trim("steel", boxAt(-8.7, loft, z, 0.03, 1.1, 0.03), boxAt(-8.7, loft - 1.1, z, 0.6, 0.1, 0.6));
    trim("lamp", boxAt(-8.7, loft - 1.2, z, 0.3, 0.08, 0.3));
    light(-8.7, loft - 1.6, z, 9, AMBER, 1.3);
  }
  gather(-7.6, DECK, 13.6, 0.45);

  // The outside stair to the gallery, and an iron ladder from there to the roof.
  const [g0, g1] = [z0 - 1.6, z0];
  // It keeps clear of the foot of the arch.
  const flight = x0 + 2.7;
  stairs(at(flight, DECK, g0 - 4.7), at(flight, GALLERY, g0), 1.1, [-1, 1]);
  build("grating", slab(x0 + 0.1, x1 - 0.1, g0, g1, GALLERY, 0.08));
  for (const z of [g0 + 0.08, (g0 + g1) / 2]) trim("steel", bar("steel", at(x0 + 0.1, GALLERY - 0.18, z), at(x1 - 0.1, GALLERY - 0.18, z), 0.12, 0.2));
  rail(at(x0 + 0.15, GALLERY, g0 + 0.05), at(flight - 0.6, GALLERY, g0 + 0.05));
  rail(at(flight + 0.6, GALLERY, g0 + 0.05), at(x1 - 0.15, GALLERY, g0 + 0.05));
  rail(at(x1 - 0.15, GALLERY, g0 + 0.05), at(x1 - 0.15, GALLERY, g1));
  rail(at(x0 + 0.15, GALLERY, g0 + 0.05), at(x0 + 0.15, GALLERY, g1));
  for (const x of [x0 + 0.25, flight + 0.75, x1 - 0.25]) build("steel", boxAt(x, GALLERY - 0.08, g0 + 0.14, 0.18, GALLERY - DECK - 0.08, 0.18));
  build("deck_green", boxAt(-7, GALLERY + 2.1, g1 - 0.02, 0.95, 2.1, 0.1));
  trim("concrete", boxAt(-7, GALLERY + 2.35, g1, 1.25, 0.25, 0.16));
  const rungs = 16, spacing = 0.28;
  for (const s of [-1, 1]) trim("steel", boxAt(LADDER + s * 0.27, eaves + 1.05, g1 - 0.16, 0.05, eaves + 1.05 - GALLERY, 0.05));
  for (let i = 0; i < rungs; i++) trim("steel", boxAt(LADDER, GALLERY + 0.32 + i * spacing, g1 - 0.16, 0.54, 0.035, 0.035));
  ladders.push({ foot: at(LADDER, GALLERY + 0.3, g1 - 0.16), out: at(0, 0, -1), lean: 0, spacing, rungCount: rungs, land: at(LADDER, eaves + 0.42, g1 + 0.6), crest: eaves + 0.3 });

  // ---------------------------------------------------------------- the rope walk
  const { x0: posts, x1: rear, z0: near, z1: far, front: high0, back: low1 } = WALK;
  const SPANS = 12, gap = (far - near - 0.4) / SPANS;
  build("corrugated", sloping("corrugated", at(posts - 0.7, high0 + 0.12, (near + far) / 2), at(rear + 0.6, low1 + 0.02, (near + far) / 2), far - near + 0.6, 0.1));
  for (const [x, y] of [[posts, high0 - 0.24], [rear, low1 - 0.14]]) timber(at(x, y, near), at(x, y, far), 0.24, 0.3);
  for (let i = 0; i <= SPANS; i++) {
    const z = near + 0.2 + gap * i;
    build("harbor_timber", boxAt(posts, high0 - 0.35, z, 0.3, high0 - 0.35 - DECK, 0.3), boxAt(rear, low1 - 0.25, z, 0.24, low1 - 0.25 - DECK, 0.24));
    trim("concrete", boxAt(posts, DECK + 0.16, z, 0.42, 0.16, 0.42));
    timber(at(posts - 0.6, high0 - 0.02, z), at(rear + 0.45, low1 - 0.05, z), 0.14, 0.2);
    for (const s of [-1, 1]) if (i + s >= 0 && i + s <= SPANS) trim("harbor_timber", bar("harbor_timber", at(posts, high0 - 1.15, z), at(posts, high0 - 0.4, z + s * 0.75), 0.14));
    // Boards close the lower part of the back, over the tracks.
    if (i < SPANS) for (let k = 0; k < 4; k++) dress("harbor_timber", rear - 0.05, rear + 0.05, DECK + 0.05 + k * 0.28, DECK + 0.31 + k * 0.28, z + 0.12, z + gap - 0.12);
  }
  solid.push(slab(rear - 0.06, rear + 0.06, near, far, DECK + 1.17, 1.17, "wood"));
  timber(at(rear, DECK + 1.22, near), at(rear, DECK + 1.22, far), 0.2, 0.1);
  // An apron under the eave keeps the soot of the trains off the rope. Pim gets a foot against it on the way up from a train.
  build("harbor_timber", slab(rear + 0.42, rear + 0.5, near - 0.3, far + 0.3, low1 - 0.06, 0.95, "harbor_timber"));
  // Three strands run from the hooks at the inland end to the sledge that twists them into one.
  const [hooks, sledge] = [far - 1.6, near + 4];
  for (const [z, wide] of [[hooks, 0.5], [sledge, 1.1]]) {
    build("stall_frame", boxAt(9.1, 41.45, z, 1.9, 0.16, wide), boxAt(9.1, 40.2, z, 1.9, 0.2, wide));
    for (const dx of [-0.85, 0.85]) build("stall_frame", boxAt(9.1 + dx, 41.3, z, 0.18, 1.1, 0.24));
  }
  build("iron", boxAt(9.1, 41.35, hooks + 0.3, 1.2, 1, 0.12));
  for (const x of [8.55, 9.1, 9.65]) {
    trim("rope", bar("rope", at(x, 41.05, hooks), at(9.1 + (x - 9.1) * 0.5, 41.05, sledge), 0.07));
    trim("brass", boxAt(x, 41.12, hooks - 0.28, 0.1, 0.14, 0.14));
  }
  for (let z = hooks - 5; z > sledge + 2; z -= 5) {
    timber(at(8.1, 40.95, z), at(10.1, 40.95, z), 0.12);
    for (const x of [8.2, 10]) build("harbor_timber", boxAt(x, 40.9, z, 0.12, 0.9, 0.12));
    for (const x of [8.82, 9.38]) trim("harbor_timber", boxAt(x, 41.2, z, 0.05, 0.2, 0.05));
  }
  for (const z of [8, 16, 24]) {
    trim("lamp", boxAt(9.1, 43.16, z, 0.3, 0.1, 0.3));
    trim("steel", boxAt(9.1, 43.6, z, 0.03, 0.46, 0.03));
    light(9.1, 42.7, z, 7, AMBER, 0.8);
  }

  // ---------------------------------------------------------------- what stands in the lane
  // The boards across the timber side, a hand's breadth apart in places.
  for (let i = 0, z = LANE + 0.3; z < 33.6; i++, z += 0.62) dress("stall_wood", KERB + 0.2, posts - 0.7, DECK + 0.01, DECK + 0.03 + 0.012 * ((i * 7) % 3), z + 0.02, z + 0.6);
  dress("harbor_timber", posts - 0.62, posts - 0.42, DECK, DECK + 0.06, LANE, 33.8);
  put("yard-cart", { x: 5.35, y: DECK, z: 17.4, turn: 0.1 });
  crate(5.8, DECK, 13.7, 1.35, 1.05, 1.35);
  crate(5.75, DECK, 12.2, 1.4, 1.05, 1.4);
  crate(5.8, 41.05, 12.25, 1.2, 1, 1.2);
  crate(-3.5, DECK, 14.5, 1.2, 1.1, 1.2);
  crate(-3.6, DECK, 13.1, 1.1, 0.8, 1.1);
  crate(-3.4, DECK, 0.4, 1.2, 1, 1.2);
  put("market-street-barrels", { x: -3.5, y: DECK, z: 18.4, turn: 0.4 });
  put("cycle", { x: -4, y: DECK, z: 20.6, turn: Math.PI / 2 });
  // Battens for the next set are stacked across the way: the first vault.
  for (const x of [-1.4, 1.6]) block("harbor_timber", x - 0.12, x + 0.12, DECK, 40.16, 2.8, 3.7);
  for (let k = 0; k < 5; k++) for (let j = 0; j < 5; j++) dress(k % 2 ? "pine_board" : "stall_pale", -2 + 0.13 * ((k * 3 + j) % 4), 2.1 - 0.12 * ((k + j * 2) % 4), 40.16 + k * 0.155, 40.3 + k * 0.155, 2.8 + j * 0.18, 2.965 + j * 0.18);
  solid.push(slab(-2, 2.1, 2.8, 3.7, 40.93, 0.77, "wood"));
  for (const [name, x, z, turn] of [["rope-coil", 5.9, 24.6, 2.2], ["rope-coil-low", 5.75, 22.9, 4], ["rope-coil", 5.9, 7.4, 3.4], ["rope-coil-low", 5.7, 5.8, 1], ["rope-coil", 6, 31.8, 3.9], ["rope-spool", 5.5, 28.2, 0.4], ["rope-spool", 6, 9.6, 1.2], ["rope-loose", 4.7, 26.4, 0.1]] as const) put(name, { x, y: DECK, z, turn });
  // Painted flats lean on the workshop to dry: a sea for the last act, and a sky.
  flat(at(-3.3, DECK, 16.4), at(x1 + 0.36, 44.4, 16.4), 2.7, "sailcloth", true);
  flat(at(-3.2, DECK, -0.9), at(x1 + 0.36, 43.6, -0.9), 1.2, "teal_cloth");
  /** A painted flat on its frame, from its foot on the floor to its head on the wall. It is painted on the side that faces up. */
  function flat(foot: Vector3, head: Vector3, wide: number, surface: string, painted = false) {
    build(surface, sloping(surface, foot, head, wide, 0.05));
    const lift = bar("", foot, head, 1).turn, out = at(0, 1, 0).applyQuaternion(lift), across = at(1, 0, 0).applyQuaternion(lift);
    const move = (p: Vector3, up: number, side: number) => p.clone().addScaledVector(out, up).addScaledVector(across, side);
    for (const s of [-1, 1]) trim("stall_pale", bar("stall_pale", move(foot, -0.02, (s * wide) / 2), move(head, -0.02, (s * wide) / 2), 0.1, 0.12, out));
    for (const p of [foot.clone().lerp(head, 0.015), head]) trim("stall_pale", bar("stall_pale", move(p, -0.02, -wide / 2), move(p, -0.02, wide / 2), 0.1, 0.12, out));
    if (!painted) return;
    const up = head.clone().sub(foot).normalize(), size = [wide - 0.1, foot.distanceTo(head) - 0.1];
    marks.push({ cell: ESTUARY, place: new Matrix4().makeBasis(up.clone().cross(out).multiplyScalar(size[0]), up.clone().multiplyScalar(size[1]), out).setPosition(move(foot.clone().lerp(head, 0.5), 0.012, 0)) });
  }
  function crate(x: number, y: number, z: number, wide: number, tall: number, deep: number) {
    build("stall_wood", boxAt(x, y + tall, z, wide, tall, deep));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) trim("stall_pale", boxAt(x + (sx * wide) / 2, y + tall + 0.02, z + (sz * deep) / 2, 0.09, tall + 0.02, 0.09));
    for (const up of [0.1, tall]) for (const s of [-1, 1]) trim("stall_pale", boxAt(x + (s * wide) / 2, y + up + 0.01, z, 0.06, 0.1, deep), boxAt(x, y + up + 0.01, z + (s * deep) / 2, wide, 0.1, 0.06));
  }

  rail(at(0.05, DECK, 33.9), at(12.85, DECK, 33.9));
  rail(at(12.85, DECK, 33.9), at(12.85, DECK, LANE));
  rail(at(-12.85, DECK, 35.95), at(-12.85, DECK, z1 + 0.1));
  light(-3.4, 43.6, 27, 11, PALE, 0.6);
  stroll(at(2.6, DECK, 29), at(2.6, DECK, 8));
  gather(-2.4, DECK, 21.6);
  gather(7.9, DECK, 21.9, 0.2);
  gather(3.2, DECK, 10.5);
}
