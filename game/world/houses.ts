// The ordinary houses that fill the lower city. Each keeps the footprint and the height it was given, and gets a kind that suits
// them: workshops are low, warehouses long, homes tall. What stands on a roof is solid, and stays clear of piers, cables and
// trains. The fronts are painted by `look/houses.ts`, and the models come from `models/houses.py`.
import { addLadder } from "./ladders";
import { Matrix4, Quaternion, Vector3 } from "three";
import { BAYS, CORNER, FRONTS, baysIn } from "../look/houses";
import type { Tools } from "./city";
import { type Box, GROUND, orchardLine } from "./level";
import { AMBER, MOSS, RUST, boxAt, matrixAt, random } from "./place";
import type { Stone } from "./stones";
import { remember } from "./past";
import { ringHolds } from "./rings";
import { SHAPES, type Shape, leaning, part, railing } from "./shapes";

/** A wall with a front on it: its corners from the lower left around, each with its place on the wall in meters. */
export type Front = { closed?: number; corners: Vector3[]; at: [number, number][]; size: [number, number]; front: number; seed: number; brick: number; awake: number };
export const fronts: Front[] = [];
/** Slated faces that are not boxes, such as the sides of a hipped roof. */
export const slopes: Vector3[][] = [];
/** Ledges, piers and rainwater pipes on the walls. Most stand out too little to be solid, and they are only drawn from close by. */
export const dressing: Stone[] = [];
/** Level roofs covered in lead, as one outline for each slope, with its place on the sheets in meters. */
export const leads: { corners: Vector3[]; at: [number, number][] }[] = [];
/** What wears a level roof, for the map in `look/wear.ts`. Walks go from the door to what people use. */
export type LevelRoof = { frame: Matrix4; wide: number; deep: number; drains: Vector3[]; walks: Vector3[][]; smoke: Vector3[]; wet: Vector3[] };
export const roofs: LevelRoof[] = [];
/** The models on roofs and walls. They are drawn together, because there are many kinds with only a few of each. */
export const props: { name: string; place: Matrix4 }[] = [];

/** The ring around a tall chimney: how far out it is, and how high above the chimney's foot. `stack` in `models/houses.py` draws it. */
const RING = { radius: 1.6, up: 13.4 };
/** The holds on the rings of the tall chimneys. They come after the spans, which are laid out around what else Pom can hold. */
export function holdStacks({ holds, nextBeam }: Tools) {
  for (const { name, place } of props) {
    if (!name.startsWith("house-stack")) continue;
    const [x, y, z] = [place.elements[12], place.elements[13], place.elements[14]];
    holds.push(...ringHolds({ x, z, top: y + 15, radius: 0.7, foot: y + 2.22 }, y + RING.up, RING.radius, nextBeam()));
  }
}

/** The solid parts of the models. They have to match `models/houses.py`. */
export const HOUSE_SHAPES: Record<string, Shape[]> = {
  "house-tank": [part("wood", 0, 3.7, 0, 2.7, 6, 2.7)],
  "house-chimney": [part("brick", 0, 1.3, 0, 1.3, 2.6, 0.9)],
  "house-chimney-row": [part("brick", 0, 1.3, 0, 3, 2.6, 0.9)],
  "house-stack": [part("brick", 0, 1.1, 0, 2.3, 2.2, 2.3), part("brick", 0, 7.5, 0, 1.4, 15, 1.4)],
  "house-pipes": [part("ceramic", 0.05, 1.6, 0.27, 1, 3.2, 0.54)],
  "house-lamp": [part("iron", 0, 0.1, 0.7, 0.5, 0.5, 0.6)],
  "house-flue": [part("steel", 0, 1.9, 0, 0.45, 3.8, 0.45)],
  "house-skylight": [part("steel", 0, 0.5, 0, 2, 1, 3.2)],
  "house-skylight-lit": [part("steel", 0, 0.5, 0, 2, 1, 3.2)],
  "house-hut": [part("brick", 0, 1.25, 0, 2.8, 2.5, 3.4)],
  "house-vent": [part("steel", 0, 0.6, 0, 1.1, 1.2, 1.1)],
  // Two landings, one a storey above the other, and the stair between them.
  "mill-gallery": [
    ...[-1, 1].flatMap((s) => {
      const y = 1.6 + s * 1.6;
      return [part("lead", s * 3.12, y - 0.09, 0.61, 1.44, 0.18, 1.28), railing("iron", [s * 3.12 - 0.72, y, -1.21], [s * 3.12 + 0.72, y, -1.21], 1.1), railing("iron", [s * 3.8, y, 0], [s * 3.8, y, -1.21], 1.1)];
    }),
    leaning("lead", [[-2.45, 0, -0.03], [-2.45, 0, -1.21]], [[2.4, 3.2, -0.03], [2.4, 3.2, -1.21]], 0.2),
    railing("iron", [-2.4, 0, -1.21], [2.4, 3.2, -1.21], 1.1),
    part("iron", -3.75, -0.7, 1.3, 0.5, 3.6, 0.06),
  ],
  "house-main": [part("ceramic", 0, 0.75, 0, 1.1, 1.3, 5), part("ceramic", 0, -0.4, 2.9, 1.1, 2.4, 1.1)],
  // Over a loading door: a canopy, the arm of the hoist and two posts that keep carts off the frame.
  "mill-hoist": [part("iron", 0, 4.2, 0.94, 0.19, 0.19, 1.87), part("lead", 0, 3.61, 0.68, 3.24, 0.1, 1.5, 0.15), ...[-1.43, 1.43].map((x) => part("wood", x, 0.38, 0.25, 0.16, 0.76, 0.5))],
  // What people have on the flat roofs.
  "roof-chair": SHAPES["roof-chair"],
  "roof-bench": [
    part("wood", 0, .445, -.14, 2.1, .89, .8),
    part("awning", 0, 2.2, 0, 2.79, .04, 1.8, .3),
    ...[-1, 1].flatMap((s) => [part("wood", s * 1.22, .975, .65, .08, 1.95, .08), part("wood", s * 1.22, 1.175, -.65, .08, 2.35, .08)]),
  ],
  "roof-pails": [part("zinc", 0, 0.14, 0, 0.72, 0.28, 0.72), part("zinc", 0.56, 0.15, -0.12, 0.29, 0.3, 0.29), part("steel", -0.5, 0.15, -0.2, 0.24, 0.3, 0.24)],
  "roof-loft": [part("wood", 0, 1.04, 0, 2.14, 2.08, 1.3)],
  "roof-wash": [part("cloth", 0, 1.45, 0, 2.7, 1, 0.2), ...[-1.32, 1.32].map((x) => part("wood", x, 1, 0, 0.08, 2, 0.08))],
  "roof-garden": [[-0.68, 0.26], [0.56, 0.28], [-0.33, -0.48]].map(([x, y]) => part("wood", x, 0.22, -y, 1.14, 0.44, 0.69)),
  "roof-ladder": [part("wood", 0, 1.45, 0.415, 0.46, 2.9, 0.07, -0.255)],
  "roof-repair": [part("lead", -0.745, 0.195, 0, 0.69, 0.39, 1.1), part("lead", 0.68, 0.215, -0.28, 0.38, 0.43, 0.38)],
  // What stands in the yards and on the pavements. They have to match `models/yards.py`.
  "yard-pump": [part("stone_house", 0, 0.32, 0.53, 1.94, 0.64, 1), part("iron", 0.71, 1.16, 0.53, 0.3, 1.04, 0.3)],
  "yard-crates": [part("wood", -0.02, 0.43, 0.63, 2.5, 0.85, 0.95), part("wood", -0.5, 1.2, 0.62, 1, 0.7, 0.8), part("wood", 1.75, 0.3, 0.7, 0.9, 0.6, 0.9)],
  "yard-barrels": [part("wood", -0.09, 0.48, 0.46, 2.1, 0.95, 0.7), part("wood", -0.4, 0.48, 1.1, 0.68, 0.95, 0.68)],
  "yard-coal": [part("wood", 0, 0.45, 0.95, 3.1, 0.9, 1.9)],
  "yard-cart": [part("wood", 0, 0.6, 0.95, 1.6, 1.2, 2)],
  "yard-spares": [part("ceramic", 0, 0.32, 0.87, 3.5, 0.62, 1.6), part("ceramic", 0, 0.82, 0.87, 3.5, 0.5, 1.02)],
  "yard-run": [part("ceramic", 0, 0.53, 0.5, 4, 1.06, 0.7)],
  ...Object.fromEntries(["length", "sleeve", "straps"].map((mend) => [`yard-run-${mend}`, [part("ceramic", 0, 0.53, 0.5, 4, 1.06, 0.7)]])),
  "yard-run-end": [part("ceramic", 0.6, 0.53, 0.55, 1.2, 1.06, 0.7)],
  "yard-run-start": [part("ceramic", -0.6, 0.53, 0.55, 1.2, 1.06, 0.7)],
  "yard-arch": [
    part("brick", 0, 6.95, 0, 8.4, 2.9, 16),
    ...[-1, 1].flatMap((s) => [part("brick", s * 3.85, 1.75, 0, 0.7, 7.5, 16), part("brick", s * 2.95, 4.85, 0, 1.3, 1.3, 16)]),
  ],
  "yard-planks": [part("wood", 0, 0.41, -1.3, 1.5, 0.82, 0.46)],
};

/** What the bricks of a house are called, by the number that its front knows them by. */
export const BRICKS = ["brick_soot", "brick_house", "brick_dark", "brick_blue", "brick_tan", "brick_pale"];
export type Look = Pick<Front, "seed" | "brick" | "awake">;

const UP = new Vector3(0, 1, 0);
const WALL_TOP = 0.9;
/** Points along the cable that Pim rides, hanging up to 6 m under it. */
const cable = Array.from({ length: Math.ceil(orchardLine.ride.length / 3) }, (_, i) => orchardLine.ride.at(i * 3, new Vector3()));
/** The upright box around a box that may be turned. */
export function around({ center, half, turn }: Box) {
  const { x: hx, y: hy, z: hz } = half;
  const { x: qx, y: qy, z: qz, w: qw } = turn;
  if (qx === 0 && qy === 0 && qz === 0) {
    return {
      min: new Vector3(center.x - hx, center.y - hy, center.z - hz),
      max: new Vector3(center.x + hx, center.y + hy, center.z + hz),
    };
  }
  const x2 = qx + qx, y2 = qy + qy, z2 = qz + qz;
  const xx = qx * x2, xy = qx * y2, xz = qx * z2;
  const yy = qy * y2, yz = qy * z2, zz = qz * z2;
  const wx = qw * x2, wy = qw * y2, wz = qw * z2;
  const rx = Math.abs(1 - (yy + zz)) * hx + Math.abs(xy - wz) * hy + Math.abs(xz + wy) * hz;
  const ry = Math.abs(xy + wz) * hx + Math.abs(1 - (xx + zz)) * hy + Math.abs(yz - wx) * hz;
  const rz = Math.abs(xz - wy) * hx + Math.abs(yz + wx) * hy + Math.abs(1 - (xx + yy)) * hz;
  return {
    min: new Vector3(center.x - rx, center.y - ry, center.z - rz),
    max: new Vector3(center.x + rx, center.y + ry, center.z + rz),
  };
}

/** Fronts on the four sides of an upright box, from `foot` to `head`. */
export function upright(x: number, z: number, w: number, d: number, foot: number, head: number, front: (side: number) => number, look: Look) {
  for (let side = 0; side < 4; side++) {
    const a = (side * Math.PI) / 2;
    const [size, out] = side % 2 ? [d, w / 2] : [w, d / 2];
    const [across, ahead] = [new Vector3(Math.cos(a), 0, -Math.sin(a)), new Vector3(Math.sin(a), 0, Math.cos(a))];
    const at = (s: number, y: number) => new Vector3(x, y, z).addScaledVector(ahead, out).addScaledVector(across, (s * size) / 2);
    const tall = head - foot;
    fronts.push({ corners: [at(-1, foot), at(1, foot), at(1, head), at(-1, head)], at: [[0, 0], [size, 0], [size, tall], [0, tall]], size: [size, tall], front: front(side), ...look });
  }
}
/** A level coping. From close by it is a row of stones, worn unlike each other. */
export function coped(box: Box, roll: () => number, { trim }: Pick<Tools, "trim">) {
  trim(box.surface, box);
  const along = box.half.x > box.half.z ? "x" : "z";
  const count = Math.max(1, Math.round((box.half[along] * 2) / 0.95));
  for (let i = 0; i < count; i++) {
    // Here and there one is missing.
    if (roll() < 0.03) continue;
    const half = box.half.clone();
    half[along] = box.half[along] / count - 0.012;
    half[along === "x" ? "z" : "x"] += 0.003 + roll() * 0.01;
    half.y += 0.003 + roll() * 0.008;
    const offset = new Vector3();
    offset[along] = ((i + 0.5) / count - 0.5) * box.half[along] * 2;
    const other = roll();
    dressing.push({ ...box, surface: other < 0.3 ? "kerb" : box.surface, ...(other < 0.45 && { worn: other }), half, center: offset.applyQuaternion(box.turn).add(box.center) });
  }
}
/** Moss at the foot of a wall. It grows `up` the wall and `out` over the floor. `place` is at the foot and faces away from the wall. */
export function mossy(place: Matrix4, wide: number, up: number, out: number, { mark }: Pick<Tools, "mark">) {
  const turn = Math.atan2(place.elements[8], place.elements[10]);
  const [low, flat] = [new Vector3(0, up / 2, 0.01).applyMatrix4(place), new Vector3(0, 0.004, out / 2).applyMatrix4(place)];
  mark(MOSS, low.x, low.y, low.z, wide, up, turn);
  mark(MOSS, flat.x, flat.y, flat.z, wide * 1.1, out, turn + Math.PI, true);
}

const SHEET = 1.05;
let sheets = 0;
/** A shallow crown sheds water across the folded sheets to the two scuppers. Says what is known about the roof so far, for more wear to be added. */
export function leadRoof(frame: Matrix4, wide: number, deep: number, floor: number): LevelRoof {
  const run = deep / 2 - 0.4, half = wide / 2 - 0.39;
  const first = 1.1 - wide / 2;
  const at = (x: number, y: number, z: number) => new Vector3(x, y, z).applyMatrix4(frame);
  for (const s of [-1, 1]) {
    const pitch = s * 0.04 / run;
    const [ridge, eave] = [floor + 0.049, floor + 0.009];
    // The rolls lie where one sheet meets the next. Every slope counts on from the last one, so that no two have the same sheets.
    const along = (x: number) => sheets * SHEET + (s * x - first);
    leads.push({
      corners: [at(-s * half, eave, s * (run + 0.01)), at(s * half, eave, s * (run + 0.01)), at(s * half, ridge, 0), at(-s * half, ridge, 0)],
      at: [[along(-s * half), run], [along(s * half), run], [along(s * half), 0], [along(-s * half), 0]],
    });
    sheets += Math.ceil(wide / SHEET) + 1;
    for (let x = first; x < wide / 2 - 0.5; x += SHEET) dressing.push(part("lead", s * x, floor + 0.04, s * run / 2, 0.032, 0.04, run, pitch)(frame));
    const x = s * (wide / 2 - CORNER - 0.15);
    dressing.push(part("lead", x, floor + 0.04, s * (deep / 2 - 0.16), 0.38, 0.14, 1.12)(frame),
      part("lead", x, floor - 0.08, s * (deep / 2 + 0.34), 0.32, 0.32, 0.14)(frame));
  }
  const roof: LevelRoof = { frame, wide, deep, drains: [-1, 1].map((s) => at(s * (wide / 2 - CORNER - 0.15), floor, s * (deep / 2 - 0.5))), walks: [], smoke: [], wet: [] };
  roofs.push(roof);
  return roof;
}

/** Builds a house on each block. They choose their own bricks, unless they get one of `BRICKS`. `ground` is where their walls start. */
export function buildHouses(tools: Tools, blocks: Box[], bricks?: string, ground = GROUND) {
  const cell = 32;
  const grid = new Map<number, { min: Vector3; max: Vector3 }[]>();
  const key = (ix: number, iz: number) => ix + 4096 * iz;
  for (let i = 0; i < tools.solid.length; i++) {
    const b = around(tools.solid[i]);
    const x0 = Math.floor(b.min.x / cell), x1 = Math.floor(b.max.x / cell);
    const z0 = Math.floor(b.min.z / cell), z1 = Math.floor(b.max.z / cell);
    for (let iz = z0; iz <= z1; iz++) for (let ix = x0; ix <= x1; ix++) {
      const k = key(ix, iz);
      let list = grid.get(k);
      if (!list) grid.set(k, (list = []));
      list.push(b);
    }
  }
  const seen = new Set<{ min: Vector3; max: Vector3 }>();
  for (const block of blocks) {
    const { center, half } = block;
    // A house follows from where it stands, so that a new place does not change the others.
    const roll = random(Math.round(center.x * 7919 + center.z * 104729));
    const minY = center.y + half.y + 0.05;
    const minX = center.x - half.x - 2, maxX = center.x + half.x + 2;
    const minZ = center.z - half.z - 2, maxZ = center.z + half.z + 2;
    const x0 = Math.floor(minX / cell), x1 = Math.floor(maxX / cell);
    const z0 = Math.floor(minZ / cell), z1 = Math.floor(maxZ / cell);
    const near: { min: Vector3; max: Vector3 }[] = [];
    seen.clear();
    for (let iz = z0; iz <= z1; iz++) for (let ix = x0; ix <= x1; ix++) {
      const list = grid.get(key(ix, iz));
      if (!list) continue;
      for (let j = 0; j < list.length; j++) {
        const b = list[j];
        if (b.max.y > minY && b.min.x < maxX && b.max.x > minX && b.min.z < maxZ && b.max.z > minZ && !seen.has(b)) {
          seen.add(b);
          near.push(b);
        }
      }
    }
    house(tools, block, roll, near, ground, bricks);
  }
}

function house(tools: Tools, block: Box, roll: () => number, standing: { min: Vector3; max: Vector3 }[], ground: number, own?: string) {
  const { build, trim, solid, vents, light, mark, hold } = tools;
  /** What stands on the roof so far, in the turned map. */
  const placed: { name: string; x: number; z: number }[] = [];
  const { center, half } = block;
  const top = center.y + half.y;
  const storeys = Math.round((top - ground - 0.8) / 3.2);
  const [wide, deep] = [half.x * 2, half.z * 2];
  const [short, long] = [Math.min(wide, deep), Math.max(wide, deep)];
  const seed = roll();
  const put = (name: string, place: Matrix4) => {
    props.push({ name, place });
    addLadder(name, place);
    solid.push(...(HOUSE_SHAPES[name.split("/")[0]] ?? []).map((shape) => shape(place)));
  };
  const pick = <T,>(...of: T[]) => of[Math.floor(roll() * of.length)];

  /** The map turned so that x runs along the longer side. */
  const turn = wide >= deep ? (center.x > 0 ? 0 : Math.PI) : roll() < 0.5 ? Math.PI / 2 : -Math.PI / 2;
  const frame = matrixAt({ x: center.x, y: top, z: center.z, turn });
  const here = (x: number, y: number, z: number) => new Vector3(x, y, z).applyMatrix4(frame);
  const taken: { min: Vector3; max: Vector3 }[] = [...standing];
  /** Whether nothing stands in a box over the roof, given in the turned map, and Pim can still pass under the cable. */
  const clear = (x: number, z: number, w: number, h: number, d: number, from = 0.25) => {
    const { min, max } = around(part("", x, from + h / 2, z, w, h, d)(frame));
    if (taken.some((b) => b.min.x < max.x && b.max.x > min.x && b.min.y < max.y && b.max.y > min.y && b.min.z < max.z && b.max.z > min.z)) return false;
    return cable.every((p) => p.x < min.x - 3 || p.x > max.x + 3 || p.z < min.z - 3 || p.z > max.z + 3 || p.y - 8 > max.y);
  };
  const claim = (x: number, z: number, w: number, h: number, d: number) => taken.push(around(part("", x, h / 2, z, w, h, d)(frame)));

  // ---------------------------------------------------------------- what kind of house it is
  const open = (h: number) => clear(0, 0, long, h, short);
  const small = short < 12 && long < 13;
  type Roof = "flat" | "gables" | "saw" | "hip" | "mansard";
  const [kind, roof]: [keyof typeof FRONTS, Roof] = !open(7)
    ? [pick("homes", "store", "store"), "flat"]
    : storeys <= 4 && short >= 12
      ? pick(["workshop", "saw"], ["workshop", "saw"], ["workshop", "gables"], ["store", "flat"])
      : small
        ? storeys <= 5 ? pick(["warehouse", "gables"], ["homes", "gables"], ["homes", "hip"]) : pick(["homes", "hip"], ["warehouse", "gables"], ["homes", "flat"], ["blind", "flat"])
        : long / short >= 1.4
          ? pick(["warehouse", "gables"], ["warehouse", "gables"], ["homes", "gables"], ["store", "flat"])
          : pick(["homes", "mansard"], ["homes", "mansard"], ["homes", "flat"], ["store", "flat"], ["warehouse", "gables"], ["homes", "hip"]);
  const brick = own ? BRICKS.indexOf(own) : kind === "homes" ? pick(0, 1, 1, 2, 4) : kind === "workshop" ? pick(0, 0, 1) : pick(0, 1, 2, 3);
  const bricks = BRICKS[brick];
  /** Few are awake, and some of them are busy. */
  const awake = roll() < 0.25 ? 0.04 : 0.12 + 0.2 * roll();
  /** Whether the lamps are on under its roof lights. */
  const lamplit = awake > 0.05 && (seed * 31) % 1 < 0.75;

  // ---------------------------------------------------------------- walls
  const wall = (corners: Vector3[], at: [number, number][], size: [number, number], front: number) => fronts.push({ corners, at, size, front, seed: (seed + fronts.length * 0.137) % 1, brick, awake });
  const look = { seed, brick, awake };
  // A long house turns its narrow ends to its neighbors, and some of those are blank.
  const blank = [0, 1, 2, 3].map((side) => kind !== "workshop" && (side % 2 ? deep : wide) <= short + 0.1 && roll() < 0.35);
  const frontOf = (side: number) => (blank[side] ? FRONTS.blind : FRONTS[kind]);
  upright(center.x, center.z, wide, deep, ground, top, frontOf, look);
  solid.push({ ...block, surface: "brick" });
  const stone = kind === "homes" || kind === "store" ? "stone_house" : bricks;
  /** A ledge all the way around, its top at `y`. */
  const ledge = (y: number, out: number, thick: number, surface = stone) => {
    for (const s of [-1, 1]) dressing.push(boxAt(center.x + s * (half.x + out / 2), y, center.z, out, thick, deep + out * 2, surface), boxAt(center.x, y, center.z + s * (half.z + out / 2), wide, thick, out, surface));
  };
  const base = ground + BAYS[FRONTS[kind]].ground;
  ledge(base + 0.12, 0.14, 0.26);
  ledge(top + 0.02, 0.34, 0.24, "stone_house");
  ledge(top - 0.22, 0.2, 0.3);
  if (kind === "homes" && storeys > 5) ledge(top - 3.35, 0.12, 0.2);
  // Piers between the bays carry the ledge. Homes only have them at the corners.
  for (let side = 0; side < 4; side++) {
    const a = (side * Math.PI) / 2;
    const [size, out] = side % 2 ? [deep, half.x] : [wide, half.z];
    const bays = baysIn(frontOf(side), size);
    const each = (size - 2 * CORNER) / bays;
    const places = kind === "homes" ? [] : Array.from({ length: bays - 1 }, (_, i) => (i + 1) * each + CORNER - size / 2);
    for (const s of [CORNER * 0.42 - size / 2, ...places, size / 2 - CORNER * 0.42]) {
      const [x, z] = [center.x + Math.sin(a) * (out + 0.1) + Math.cos(a) * s, center.z + Math.cos(a) * (out + 0.1) - Math.sin(a) * s];
      const w = Math.abs(s) > size / 2 - CORNER ? CORNER * 0.84 : 0.55;
      dressing.push(boxAt(x, top - 0.4, z, side % 2 ? 0.2 : w, top - 0.4 - ground, side % 2 ? w : 0.2, bricks));
    }
    // Rain runs down from the gutter beside one of the corners.
    if (side % 2 === (wide >= deep ? 0 : 1)) {
      const s = size / 2 - CORNER - 0.15;
      dressing.push(boxAt(center.x + Math.sin(a) * (out + 0.14) + Math.cos(a) * s, top - 0.1, center.z + Math.cos(a) * (out + 0.14) - Math.sin(a) * s, 0.17, top - ground, 0.17, "lead"));
    }
  }

  // What leaks and rusts, apart from what shapes the house.
  const age = random(Math.round(seed * 1e6) + 5);
  /** Rust that runs down a wall from a bolt, `s` meters along it from the middle and `y` high. */
  const rusty = (side: number, s: number, y: number, w: number, long: number) => {
    const a = (side * Math.PI) / 2, out = (side % 2 ? half.x : half.z) + 0.012;
    mark(RUST, center.x + Math.sin(a) * out + Math.cos(a) * s, y - long / 2, center.z + Math.cos(a) * out - Math.sin(a) * s, w, long, a);
  };
  // Iron straps hold the downpipe, and some of them rust.
  for (const side of wide >= deep ? [0, 2] : [1, 3]) for (let y = ground + 2.6; y < top - 1; y += 3.2)
    if (age() < 0.4) rusty(side, (side % 2 ? deep : wide) / 2 - CORNER - 0.15 + (age() < 0.5 ? -0.16 : 0.16), y, 0.35 + age() * 0.25, 0.8 + age() * 1.2);

  // A blank wall shows what has happened to it, above what stands on the ground. Some have stayed as they were built.
  for (let side = 0; side < 4; side++) {
    if (frontOf(side) !== FRONTS.blind || age() < 0.2) continue;
    const a = (side * Math.PI) / 2, [size, out] = side % 2 ? [deep, half.x] : [wide, half.z];
    const bays = baysIn(FRONTS.blind, size), each = (size - 2 * CORNER) / bays, s = (Math.floor((bays - 1) / 2) + 0.5) * each + CORNER - size / 2;
    remember(tools, {
      frame: matrixAt({ x: center.x + Math.sin(a) * out + Math.cos(a) * s, y: ground, z: center.z + Math.cos(a) * out - Math.sin(a) * s, turn: a }),
      room: each - 0.7, from: BAYS[FRONTS.blind].ground + 0.4, high: top - ground - 1, other: BRICKS[[1, 4, 3, 2, 5, 4][brick]],
    }, age);
  }

  /** Puts a model against a wall, `s` meters along it from the middle and with its foot at `y`. */
  const against = (name: string, side: number, s: number, y: number) => {
    const a = (side * Math.PI) / 2;
    const out = side % 2 ? half.x : half.z;
    put(name, matrixAt({ x: center.x + Math.sin(a) * out + Math.cos(a) * s, y, z: center.z + Math.cos(a) * out - Math.sin(a) * s, turn: a }));
  };
  /** The side that looks to the middle of the valley, where the streets are. */
  const street = center.x > 0 ? 3 : 1;
  if (!own && (kind === "warehouse" || kind === "workshop") && deep >= 10 && seed < .52) {
    // Its ladder moves along the wall when something stands in front of it.
    const out = center.x + (street === 1 ? 1 : -1) * (half.x + 1);
    const free = (s: number) => {
      const z = center.z + (street === 1 ? -s : s), y = ground + 1.5;
      return !standing.some(({ min, max }) => min.x < out + 1 && max.x > out - 1 && min.z < z + 4.2 && max.z > z - 4.2 && min.y < y && max.y > y);
    };
    against("mill-gallery", street, [0, 2, -2].find(free) ?? 0, Math.min(top - 6, ground + BAYS[FRONTS[kind]].ground + .12));
  }
  // Steam comes up the wall from the mains under the street.
  if (kind !== "homes" && roll() < 0.75) {
    const side = pick(0, 2, street);
    const size = side % 2 ? deep : wide;
    const bays = baysIn(frontOf(side), size);
    const s = size / 2 - CORNER - ((size - 2 * CORNER) / bays) * (bays > 1 ? 1 : 0) - (bays > 1 ? 0 : 0.3);
    const level = Math.round((top - ground) / 3.2 - 0.25);
    for (let k = 0; k < level; k++) {
      against("house-pipes", side, s, top - (k + 1) * 3.2);
      if (age() < 0.35) rusty(side, s + (age() - 0.5) * 0.5, top - k * 3.2 - 0.6, 0.3 + age() * 0.3, 0.9 + age() * 1.2);
    }
    if (roof === "flat") against("house-pipes-top", side, s, top - 0.15);
  }
  if (awake > 0.05) {
    const side = roll() < 0.6 ? street : pick(0, 2);
    against("house-lamp", side, 0, ground + 3.3);
    rusty(side, 0, ground + 3.25, 0.28, 0.5 + age() * 0.3);
    const a = (side * Math.PI) / 2;
    const out = (side % 2 ? half.x : half.z) + 1;
    light(center.x + Math.sin(a) * out, ground + 3, center.z + Math.cos(a) * out, 13, AMBER, 0.9);
  }

  // ---------------------------------------------------------------- the roof
  /** Builds a box that is given in the turned map, from the top of the walls. */
  const raise = (surface: string, x: number, y: number, z: number, w: number, h: number, d: number, tip = 0) => build(surface, part(surface, x, y, z, w, h, d, tip)(frame));
  /** Chance for wear and tear, apart from the one that shapes the house. */
  const wear = random(Math.round(seed * 1e6));
  const cope = (x: number, y: number, z: number, w: number, h: number, d: number) => coped(part("house_coping", x, y, z, w, h, d)(frame), wear, { trim });
  /** Solid, but drawn by something else. */
  const fill = (surface: string, x: number, y: number, z: number, w: number, h: number, d: number, tip = 0) => solid.push(part(surface, x, y, z, w, h, d, tip)(frame));
  const smoke = (x: number, y: number, z: number, size: number) => vents.push({ at: here(x, y, z), size, rise: 4 + size });
  const stand = (name: string, x: number, y: number, z: number, own = 0) => {
    const p = here(x, y, z);
    put(name, matrixAt({ x: p.x, y: p.y, z: p.z, turn: turn + own }));
  };
  const dress = (surface: string, x: number, y: number, z: number, w: number, h: number, d: number, tip = 0) => {
    dressing.push(part(surface, x, y, z, w, h, d, tip)(frame));
  };
  // Folded aprons turn up the wall and lap over the covering.
  const flash = (x: number, y: number, z: number, w: number, d: number) => {
    for (const s of [-1, 1]) {
      dress("lead", x + s * w / 2, y + 0.07, z, 0.09, 0.2, d + 0.1);
      dress("lead", x, y + 0.07, z + s * d / 2, w, 0.2, 0.09);
    }
  };
  /** Puts something on a level roof where there is room for it. */
  const settle = (name: string, w: number, h: number, d: number, tries: [number, number][], level = 0.1, own = 0) => {
    const [across, along] = own % Math.PI ? [d, w] : [w, d];
    const spot = tries.find(([x, z]) => clear(x, z, across + 0.5, h, along + 0.5, level + 0.2));
    if (!spot) return;
    claim(spot[0], spot[1], across, level + h, along);
    placed.push({ name, x: spot[0], z: spot[1] });
    // The door of a hut opens towards the middle of the roof.
    stand(name, spot[0], level, spot[1], name.startsWith("house-hut") && spot[1] > 0 ? Math.PI : own);
    if (name.startsWith("house-chimney") || name.startsWith("house-hut")) flash(spot[0], level + (roof === "flat" ? 0.1 : 0), spot[1], across, along);
    return spot;
  };

  /** A lead roof behind a wall with a stone coping. */
  const deck = (w: number, d: number, level: number, edge = WALL_TOP) => {
    fill("slates", 0, level - 0.05, 0, w - 0.4, 0.3, d - 0.4);
    const made = leadRoof(frame, w, d, level + 0.1);
    for (const s of [-1, 1]) {
      raise(bricks, s * (w / 2 - 0.2), level + edge / 2 - 0.1, 0, 0.4, edge, d);
      raise(bricks, 0, level + edge / 2 - 0.1, s * (d / 2 - 0.2), w - 0.8, edge, 0.4);
      cope(s * (w / 2 - 0.2), level + edge - 0.17, 0, 0.42, 0.16, d + 0.02);
      cope(0, level + edge - 0.17, s * (d / 2 - 0.2), w - 0.8, 0.16, 0.42);
      for (let n = 1 + Math.floor(w / 5); n > 0; n--) mossy(new Matrix4().makeRotationY(s > 0 ? Math.PI : 0).setPosition((wear() - 0.5) * (w - 2), level + 0.1, s * (d / 2 - 0.4)).premultiply(frame), 0.6 + wear() * 2.4, 0.12 + wear() * 0.25, 0.2 + wear() * 0.6, { mark });
    }
    return made;
  };
  /** What people put on a level roof: a tank, skylights, chimneys in the wall and a hut over the stair. */
  let hatch: number[] | undefined;
  let lead: LevelRoof | undefined;
  const furnish = (w: number, d: number, level: number) => {
    const [x, z] = [w / 2, d / 2];
    const corners: [number, number][] = [[x - 2.4, z - 2.4], [2.4 - x, 2.4 - z], [x - 2.4, 2.4 - z], [2.4 - x, z - 2.4]];
    const first = Math.floor(roll() * 4);
    const from = (k: number) => [0, 1, 2, 3].map((i) => corners[(first + k + i) % 4]);
    const hut = w > 11 && d > 8.5 && settle("house-hut/" + bricks, 2.8, 2.6, 3.4, from(0), level);
    if (roll() < 0.6 || small) settle("house-tank", 3, 6.8, 3, from(1), level);
    if (kind === "homes") {
      // A row of chimneys stands in the wall between two homes.
      for (const at of w > 14 ? [-w / 4, w / 4] : [0]) {
        const spot = settle(`house-chimney-row/${bricks}`, 3, 3.6, 1, [[at, z - 0.95], [at, 0.95 - z]], level);
        if (spot && roll() < 0.14) smoke(spot[0], level + 3.3, spot[1], 4);
      }
    } else {
      const spot = settle(`house-chimney/${bricks}`, 1.3, 3.6, 1, [[x - 1.3, 0], [1.3 - x, 0]], level, Math.PI / 2);
      if (spot && roll() < 0.14) smoke(spot[0], level + 3.3, spot[1], 4);
      settle("house-flue", 0.5, 4, 0.5, [[x / 3, z - 1], [-x / 3, 1 - z]], level);
    }
    if (kind !== "homes" || w > 17) {
      const lights = Math.floor((w - 7) / 3.4);
      for (let i = 0; i < lights; i++) settle(lamplit ? "house-skylight-lit" : "house-skylight", 2, 1.2, 3.2, [[(i - (lights - 1) / 2) * 3.4, 0]], level);
    }
    for (let i = 0; i < 2; i++) settle("house-vent", 1.2, 1.4, 1.2, [[(roll() - 0.5) * (w - 4), (roll() - 0.5) * (d - 4)], [(roll() - 0.5) * (w - 4), (roll() - 0.5) * (d - 4)]], level);
    if (!hut) {
      const spot = [...corners, [0, 0], [0, 1.5 - z], [0, z - 1.5]].find(([a, b]) => clear(a, b, 1.5, 1, 1.9, level + 0.2));
      if (spot) {
        hatch = spot;
        const [a, b] = spot;
        const y = level + (roof === "flat" ? 0.1 : 0);
        dress("lead", a, y + 0.08, b, 1.2, 0.18, 1.6);
        dress("kerb", a, y + 0.19, b, 1.28, 0.08, 1.68);
        for (const side of [-1, 1]) dress("lead", a - 0.52, y + 0.24, b + side * 0.52, 0.34, 0.04, 0.09);
        dress("lead", a + 0.46, y + 0.27, b, 0.06, 0.09, 0.3);
      }
    }
  };
  /** A window with a roof of its own on a slope that faces the side `a`. */
  const dormer = (x: number, y: number, z: number, a: number) => {
    const own = new Matrix4().makeRotationY(a).setPosition(x, y, z).premultiply(frame);
    const at = (px: number, py: number, pz = 0) => new Vector3(px, py, pz).applyMatrix4(own);
    fronts.push({ corners: [at(-0.75, 0), at(0.75, 0), at(0.75, 1.9), at(-0.75, 1.9)], at: [[0, 0], [1.5, 0], [1.5, 1.9], [0, 1.9]], size: [1.5, 1.9], front: FRONTS.dormer, seed: roll(), brick, awake });
    build("lead", part("lead", 0, 0.9, -1.02, 1.6, 1.8, 2)(own));
    for (const s of [-1, 1]) {
      const tilt = part("slates", 0, 0, 0, 1.05, 0.1, 2.4)(own);
      tilt.turn.multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), -s * 0.45));
      tilt.center.copy(at(s * 0.45, 2.02, -0.98));
      trim("slates", tilt);
    }
  };

  /** Somebody works up here. Boards lead from the door to what they use, and things lie where they were last needed. */
  const livedIn = (w: number, d: number, floor: number, lead?: LevelRoof) => {
    const use = random(Math.round(seed * 1e6) + 11);
    const find = (name: string) => placed.find((each) => each.name.startsWith(name));
    const [hut, tank] = [find("house-hut"), find("house-tank")];
    const door = hut ? [hut.x + Math.sign(hut.z) * 0.35, hut.z - Math.sign(hut.z) * 2.4] : hatch && [hatch[0] - Math.sign(hatch[0]) * 1.4, hatch[1]];
    const free = (x: number, z: number, wide: number, deep: number) => Math.abs(x) + wide / 2 < w / 2 - 0.4 && Math.abs(z) + deep / 2 < d / 2 - 0.4 && clear(x, z, wide, 1, deep, floor + 0.1);
    /** Boards on battens spread the weight, so that nobody treads on the rolls. Here and there one is gone. */
    const planks = ([ax, az]: number[], [bx, bz]: number[]) => {
      const along = Math.abs(bx - ax) > Math.abs(bz - az);
      const [from, to] = along ? [Math.min(ax, bx), Math.max(ax, bx)] : [Math.min(az, bz), Math.max(az, bz)];
      const lay = (surface: string, s: number, t: number, y: number, long: number, thick: number, across: number) => dress(surface, along ? s : ax + t, floor + y, along ? az + t : s, along ? long : across, thick, along ? across : long);
      const count = Math.max(1, Math.round((to - from) / 2.1)), each = (to - from) / count;
      for (let i = 0; i < count; i++) {
        const middle = from + (i + 0.5) * each;
        for (const end of [-0.36, 0.36]) lay("wood", middle + end * each, 0, 0.02, 0.08, 0.05, 0.66);
        for (const t of [-0.22, 0, 0.22]) if (use() > 0.07) lay("wood", middle + (use() - 0.5) * 0.08, t + (use() - 0.5) * 0.02, 0.058, each - 0.03 - use() * 0.12, 0.026, 0.19);
      }
    };
    if (door) {
      const ways: number[][][] = [];
      const goals = placed.filter(({ name }) => name === "house-tank" || name.startsWith("roof-")).map(({ name, x, z }) => (name === "house-tank" && Math.abs(door[0] - x) > Math.abs(door[1] - z) ? [x + Math.sign(door[0] - x) * 2, z] : [x, z - Math.sign(z) * (name === "house-tank" ? 2 : 1.55)]));
      for (const goal of goals) {
        const legs = [[goal[0], door[1]], [door[0], goal[1]]].map((corner) => [[door, corner], [corner, goal]].filter(([a, b]) => Math.hypot(a[0] - b[0], a[1] - b[1]) > 0.5))
          .find((legs) => legs.every(([a, b]) => clear((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.abs(a[0] - b[0]) + 0.7, 1, Math.abs(a[1] - b[1]) + 0.7, floor + 0.1)));
        if (!legs) continue;
        for (const [a, b] of legs) {
          ways.push([a, b]);
          lead?.walks.push([here(a[0], floor, a[1]), here(b[0], floor, b[1])]);
          if (Math.hypot(a[0] - b[0], a[1] - b[1]) > 1.6) planks(a, b);
        }
      }
      for (const [a, b] of ways) claim((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.abs(a[0] - b[0]) + 0.7, floor + 0.3, Math.abs(a[1] - b[1]) + 0.7);
    }
    const leave = (name: string, x: number, z: number, own: number, wide: number, deep: number) => {
      if (!free(x, z, wide, deep)) return false;
      claim(x, z, wide, floor + 0.5, deep);
      stand(name, x, floor, z, own);
      return true;
    };
    if (tank) {
      const [x, z] = [tank.x - Math.sign(tank.x) * 0.5, tank.z - Math.sign(tank.z) * 1.95];
      if (leave("roof-pails", x, z, z > 0 ? Math.PI : 0, 1.2, 0.8)) lead?.wet.push(here(x, floor, z));
    }
    if (hut && use() < 0.7) {
      const s = Math.sign(hut.x);
      if (free(hut.x - s * 1.95, hut.z, 0.8, 0.5)) stand("roof-ladder", hut.x - s * 1.42, floor, hut.z, (-s * Math.PI) / 2);
    }
    for (const { name, x, z } of placed) {
      if (!name.startsWith("house-chimney")) continue;
      lead?.smoke.push(here(x, floor, z));
      const row = name.startsWith("house-chimney-row"), s = Math.sign(row ? z : x);
      if (use() < 0.55) leave("roof-sweep", row ? x + (use() - 0.5) * 1.8 : x - s * 0.85, row ? z - s * 0.85 : z, row ? (s > 0 ? Math.PI : 0) : (-s * Math.PI) / 2, 0.7, 0.7);
    }
    // A leak is covered until somebody mends it, and what was left over from the last time stands by the wall.
    const somewhere = (edge: number) => [(use() - 0.5) * (w - 3), (use() < 0.5 ? -1 : 1) * (edge ? d / 2 - edge : use() * (d / 2 - 1.6))];
    for (let tries = 0; tries < 5; tries++) {
      const [x, z] = somewhere(0);
      if (leave("roof-tarp", x, z, (use() - 0.5) * 0.5, 2.1, 1.8)) { lead?.wet.push(here(x + 0.8, floor, z)); break; }
    }
    for (let tries = 0; tries < 5; tries++) {
      const [x, z] = somewhere(0.85);
      if (leave("roof-leftovers", x, z, z > 0 ? Math.PI : 0, 1.9, 0.8)) break;
    }
  };

  // A hopper at either end feeds the pipes beside opposite corners.
  for (const s of [-1, 1]) {
    const x = s * (long / 2 - CORNER - 0.15);
    const z = s * short / 2;
    dress("lead", x, -0.11, z + s * 0.25, 0.38, 0.35, 0.32);
    if (roof === "saw") {
      dress("lead", x, 0.24, z - s * 0.16, 0.38, 0.14, 1.12);
      dress("lead", x, 0.12, z + s * 0.34, 0.32, 0.32, 0.14);
    } else if (roof !== "flat") {
      dress("lead", 0, 0.06, z + s * 0.3, long + 0.6, 0.14, 0.22);
      dress("lead", 0, 0.15, z + s * 0.39, long + 0.6, 0.09, 0.04);
    }
  }
  if (roof === "gables") {
    // Ridges run along the house, side by side where it is too deep for one.
    const count = short > 14 ? 2 : 1;
    const run = short / count / 2;
    const rise = run * (count > 1 ? 0.78 : 0.72);
    const ridge = Math.hypot(run, rise);
    const pitch = Math.atan2(rise, run);
    const raised = roll() < 0.6;
    for (let k = 0; k < count; k++) {
      const z = -short / 2 + (2 * k + 1) * run;
      for (const s of [-1, 1]) {
        raise("slates", 0, rise / 2 + 0.02, z + (s * run) / 2, long + (raised ? -0.3 : 0.5), 0.18, ridge + 0.2, s * pitch);
        // Every pair of rafters ends in a brick gable. The coping on it stands a little over the slates.
        const x = (s * long) / 2;
        if (!raised) for (const t of [-1, 1]) dress("lead", x + 0.22 * s, rise / 2 + 0.1, z + t * run / 2, 0.12, 0.18, ridge + 0.2, t * pitch);
        if (count === 1 || s === (k ? 1 : -1)) dress("lead", 0, 0.48 * rise / run + 0.22, z + s * (run - 0.48), long - 0.5, 0.24, 0.07);
        const flip = s > 0 ? 1 : -1;
        const at = (along: number, y: number) => here(x, y, z - flip * along);
        wall([at(-run, 0), at(run, 0), at(0, rise)], [[0, 0], [run * 2, 0], [run, rise]], [run * 2, rise], kind === "blind" || (k && roll() < 0.5) ? FRONTS.blind : FRONTS.gable);
        fill("brick", x - s * 0.2, rise * 0.25, z, 0.4, rise * 0.5, run);
        fill("brick", x - s * 0.2, rise * 0.55, z, 0.4, rise * 0.5, run * 0.4);
        if (raised) for (const t of [-1, 1]) raise("house_coping", x - s * 0.1, rise / 2 + 0.16, z + (t * run) / 2, 0.5, 0.26, ridge + 0.1, t * pitch);
        if (raised) dress("house_coping", x - s * 0.1, rise + 0.3, z, 0.56, 0.3, 0.6);
        if (kind === "warehouse" && !k) {
          // Goods hang from this beam, and so does Pom.
          raise("steel", x + s * 0.75, rise * 0.72, z, 1.7, 0.24, 0.18);
          hold(here(x + s * 1.1, rise * 0.72 - 0.12, z), here(x + s * 1.55, rise * 0.72 - 0.12, z));
        }
      }
      dress("lead", 0, rise + 0.12, z, long - 0.5, 0.14, 0.42);
      for (let x = 0.5 - long / 2; x < long / 2 - 0.25; x += 0.65) dress("lead", x, rise + 0.14, z, 0.055, 0.16, 0.45);
      if (count > 1 && !k) dress("lead", 0, 0.08, 0, long - 0.4, 0.1, 0.8);
      // A raised monitor draws warm air out of the middle of a mill.
      if (!own && kind !== "homes" && seed > .43 && clear(0, z, long * .42, 1.4, 1.6, rise)) {
        const span = long * .38;
        const monitor = part("iron", 0, rise + .12, z, span, 1.22, 1.22)(frame);
        dressing.push(monitor);
        solid.push(monitor);
        for (const side of [-1, 1]) {
          dress("lead", 0, rise + .89, z + side * .38, span + .36, .11, .85, side * .35);
          for (let i = 0; i < 4; i++) dress("lead", 0, rise + .23 + i * .13, z + side * .64, span, .055, .15, side * .45);
        }
      }
      // Skylights lie in the slope, and chimneys come up through the ridge.
      const lights = kind === "homes" ? 0 : Math.floor(long / 6);
      for (let i = 0; i < lights; i++) {
        const [px, s] = [((i + 0.5) / lights - 0.5) * (long - 3), roll() < 0.5 ? -1 : 1];
        dress("lead", px, rise * 0.5 + 0.1, z + (s * run) / 2, 1.7, 0.2, ridge * 0.42, s * pitch);
        dress(roll() < 0.35 ? "roof_glass" : "roof_glass_dark", px, rise * 0.5 + 0.12, z + (s * run) / 2, 1.5, 0.2, ridge * 0.42 - 0.2, s * pitch);
        for (const m of [-0.25, 0.25]) dress("lead", px + m, rise * 0.5 + 0.14, z + (s * run) / 2, 0.05, 0.2, ridge * 0.42 - 0.2, s * pitch);
      }
      if (kind === "homes") for (let i = 0; i < Math.floor(long / 5.5); i++) for (const s of [-1, 1]) if (roll() < 0.7 && (count === 1 || s === (k ? 1 : -1))) dormer(((i + 0.5) / Math.floor(long / 5.5) - 0.5) * (long - 2), rise * 0.2, z + s * run * 0.86, s > 0 ? 0 : Math.PI);
      const stacks = kind === "homes" ? [-long * 0.36, long * 0.36] : [long * pick(-0.3, 0.3)];
      for (const px of stacks) {
        if (!clear(px, z, 3, rise + 3, 1)) continue;
        stand(`${kind === "homes" ? "house-chimney-row" : "house-chimney"}/${bricks}`, px, rise - 0.7, z, Math.PI / 2);
        if (roll() < 0.14) smoke(px, rise + 2.6, z, 4);
      }
    }
  }

  if (roof === "saw") {
    // The teeth face up the valley, or across it, and never the sea.
    const along = deep >= wide;
    const face = along ? 0 : center.x > 0 ? -Math.PI / 2 : Math.PI / 2;
    const own = matrixAt({ x: center.x, y: top, z: center.z, turn: face });
    const teeth = Math.max(2, Math.round(long / 5.6));
    const each = (long - 0.8) / teeth;
    const rise = Math.min(3.1, each * 0.56);
    const w = short - 0.8;
    raise("slates", 0, 0.05, 0, long - 0.4, 0.3, short - 0.4);
    for (let k = 0; k < teeth; k++) {
      const z = long / 2 - 0.4 - k * each;
      const tip = Math.atan2(rise, each - 0.1);
      build("slates", part("slates", 0, rise / 2 + 0.05, z - each / 2, w, 0.16, Math.hypot(rise, each - 0.1), -tip)(own));
      solid.push(part("steel", 0, rise / 2, z - 0.1, w, rise, 0.2)(own));
      const at = (x: number, y: number, back = 0) => new Vector3(x, y, z - back).applyMatrix4(own);
      wall([at(-w / 2, 0), at(w / 2, 0), at(w / 2, rise), at(-w / 2, rise)], [[0, 0], [w, 0], [w, rise], [0, rise]], [w, rise], FRONTS.sawLight);
      wall([at(w / 2, 0), at(w / 2, 0, each), at(w / 2, rise)], [[0, 0], [each, 0], [0, rise]], [each, rise], FRONTS.blind);
      wall([at(-w / 2, 0, each), at(-w / 2, 0), at(-w / 2, rise)], [[0, 0], [each, 0], [each, rise]], [each, rise], FRONTS.blind);
      trim("house_coping", part("house_coping", 0, rise + 0.1, z + 0.02, w + 0.3, 0.16, 0.36)(own));
    }
    for (const s of [-1, 1]) {
      raise(bricks, 0, 0.35, s * (short / 2 - 0.2), long, 0.7, 0.4);
      raise(bricks, s * (long / 2 - 0.2), 0.35, 0, 0.4, 0.7, short - 0.8);
      cope(0, 0.645, s * (short / 2 - 0.2), long + 0.02, 0.13, 0.42);
      cope(s * (long / 2 - 0.2), 0.645, 0, 0.42, 0.13, short - 0.8);
    }
  }

  /** Four slopes that lean in to a ridge, or to a level deck when they stop at `stop` meters. */
  const lean = (inset: number, rise: number) => {
    const [x, z] = [long / 2, short / 2];
    const corners = (y: number, d: number) => [[-x + d, z - d], [x - d, z - d], [x - d, -z + d], [-x + d, -z + d]].map(([a, b]) => here(a, y, b));
    const [foot, head] = [corners(0, 0), corners(rise, inset)];
    for (let k = 0; k < 4; k++) slopes.push([foot[k], foot[(k + 1) % 4], head[(k + 1) % 4], head[k]]);
    // Rows of boxes just under the slates, each as wide as the roof is halfway up it.
    const rows = Math.max(1, Math.round(inset / 1.6));
    const slope = Math.hypot(inset, rise) / rows;
    for (let row = 0; row < rows; row++) {
      const t = (row + 0.5) / rows;
      for (const s of [-1, 1]) {
        fill("slates", 0, rise * t - 0.1, s * (z - inset * t), long - inset * t * 2, 0.2, slope + 0.1, s * Math.atan2(rise, inset));
        const box = part("slates", 0, 0, 0, Math.max(0.3, short - inset * t * 2), 0.2, slope + 0.1, Math.atan2(rise, inset))(matrixAt({ x: 0, y: 0, z: 0, turn: turn + (s * Math.PI) / 2 }));
        solid.push({ ...box, center: here(s * (x - inset * t), rise * t - 0.1, 0) });
      }
    }
    // Lead along the hips.
    for (let k = 0; k < 4; k++) {
      const [a, b] = [foot[k], head[k]];
      trim("lead", { center: a.clone().add(b).multiplyScalar(0.5), half: new Vector3(0.14, 0.07, a.distanceTo(b) / 2), turn: new Quaternion().setFromRotationMatrix(new Matrix4().lookAt(b, a, UP)), surface: "lead" });
    }
  };
  if (roof === "hip") {
    const rise = (short / 2) * 0.78;
    lean(short / 2, rise);
    if (long > short) dress("lead", 0, rise + 0.05, 0, long - short + 0.3, 0.16, 0.4);
    else dress("lead", 0, rise, 0, 0.44, 0.22, 0.44);
    for (const s of [-1, 1]) dormer(0, rise * 0.12, s * (short / 2) * 0.88, s > 0 ? 0 : Math.PI);
    const [x, y] = [long / 2 - short * 0.27, rise * 0.4];
    stand(`house-chimney/${bricks}`, pick(-x, x), y, 0, Math.PI / 2);
  }
  if (roof === "mansard") {
    const [inset, rise] = [1.7, 3.1];
    lean(inset, rise);
    const [w, d] = [long - inset * 2, short - inset * 2];
    raise("slates", 0, rise - 0.1, 0, w, 0.3, d);
    for (const s of [-1, 1]) {
      dress("lead", 0, rise + 0.16, s * (d / 2 - 0.05), w + 0.3, 0.2, 0.34);
      dress("lead", s * (w / 2 - 0.05), rise + 0.16, 0, 0.34, 0.2, d);
    }
    for (const [side, length, out] of [[0, long, short / 2], [1, short, long / 2]]) {
      const count = Math.floor((length - 3) / 2.9);
      for (let i = 0; i < count; i++) for (const s of [-1, 1]) {
        const at = ((i + 0.5) / count - 0.5) * (length - 3);
        const reach = s * (out - 0.42);
        dormer(side ? reach : at, 0.45, side ? at : reach, (side * Math.PI) / 2 + (s < 0 ? Math.PI : 0));
      }
    }
    furnish(w, d, rise + 0.05);
    livedIn(w, d, rise + 0.06);
  }
  if (roof === "flat") {
    lead = deck(long, short, 0.1);
    flash(0, 0.2, 0, long - 0.82, short - 0.82);
    // Some grew another storey, set back from the street.
    const [w, d] = [Math.floor(long * 0.5), short - 4];
    const x = (long - w) / 2 - 1.6;
    if (!small && d > 7 && kind !== "store" && clear(x, 0, w, 6, d)) {
      const at = here(x, 0, 0);
      const [aw, ad] = wide >= deep ? [w, d] : [d, w];
      upright(at.x, at.z, aw, ad, top, top + 4, () => FRONTS.blind, { ...look, seed: (seed + 0.31) % 1, brick: own ? brick : (brick + 2) % BRICKS.length });
      flash(x, 0.2, 0, w, d);
      stand("roof-service/door_green", x - w / 2, 0.23, 0, -Math.PI / 2);
      for (const side of [-1, 1]) {
        dress("iron", x, 2.45, side * (d / 2 + 0.06), 1.64, 1.18, 0.14);
        for (let i = -3; i <= 3; i++) dress("lead", x, 2.45 + i * 0.15, side * (d / 2 + 0.15), 1.56, 0.06, 0.16, side * 0.36);
      }
      claim(x, 0, w, 6, d);
      fill("brick", x, 2, 0, w, 4, d);
      raise("slates", x, 4.05, 0, w + 0.5, 0.22, d + 0.5);
      dress("house_coping", x, 3.86, 0, w + 0.3, 0.2, d + 0.3);
      stand(`house-chimney-row/${bricks}`, x, 4.1, d / 2 - 0.6);
    }
    furnish(long, short, 0.1);
    if (kind === "store") for (const s of [-1, 1]) if (clear(s * (long / 2 + 0.2), 0, 1.2, 1.5, 4)) { settle("house-main", 1.2, 1.4, 5, [[s * (long / 2 - 3), 0]], 0.1, (s * Math.PI) / 2); break; }
  }
  // Workshops and works burn coal, and their smoke goes up a tall chimney.
  if (kind === "workshop" || (kind === "store" && storeys > 4 && roll() < 0.35)) {
    const [x, z] = [long / 2 - 1.6, short / 2 - 1.6];
    const spot = ([[x, -z], [-x, z], [x, z], [-x, -z]] as const).find(([px, pz]) => clear(px, pz, 2.4, 17, 2.4, roof === "saw" ? 4 : 0.3));
    if (spot && (roll() < 0.62 || kind === "store")) {
      claim(spot[0], spot[1], 2.4, 17, 2.4);
      stand(`house-stack/${bricks}`, spot[0], 0.1, spot[1]);
      flash(spot[0], 0.1, spot[1], 2.4, 2.4);
      smoke(spot[0], 15, spot[1], 7.5);
    }
  }
  // Keep the middle clear. These sets sit against the parapet, facing in.
  if (roof === "flat" && !own) {
    if (hatch) claim(hatch[0], hatch[1], 1.5, 1, 1.9);
    const sets = ["roof-loft", "roof-wash", "roof-repair", "roof-bench", "roof-garden"];
    const first = Math.floor(seed * sets.length);
    const second = (first + 1 + Math.floor(seed * 53) % (sets.length - 1)) % sets.length;
    let furnished = false;
    for (const side of [-1, 1]) {
      const count = Math.floor((long - 1.4) / 3.2);
      for (let i = 0; i < count; i++) {
        const x = (((i + first) % count + 0.5) / count - 0.5) * (long - 1.4);
        const z = side * (short / 2 - 1.55);
        if (!clear(x, z, 3.1, 2.6, 2, 0.3)) continue;
        furnished = true;
        const set = sets[side < 0 ? first : second];
        stand(set, x, 0.225, z, side > 0 ? Math.PI : 0);
        claim(x, z, 3.1, 2, 2);
        placed.push({ name: set, x, z });
        break;
      }
    }
    if (!furnished) {
      // A corner of the service walk still fits a chair.
      for (let x = 1.45 - long / 2; x < long / 2 - 1.45; x += .6) {
        const z = [short / 2 - 1, 1 - short / 2].find(z => clear(x, z, 1.7, 1.2, 1, .3));
        if (z === undefined) continue;
        stand("roof-chair", x, .22, z, z > 0 ? Math.PI : 0);
        claim(x, z, 1.7, 1.2, 1);
        break;
      }
    }
  }
  if (lead) livedIn(long, short, 0.225, lead);
}
