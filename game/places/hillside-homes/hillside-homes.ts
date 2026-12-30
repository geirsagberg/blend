// Concrete homes stacked up the valley side like stairs, with washing between them. No rendering here.
import { Matrix4, Quaternion, Vector3 } from "three";
import type { Place } from "../place";
import { surfaces } from "./surfaces";
import type { Tools } from "../../world/city";
import { buildHouses } from "../../world/houses";
import { type Box, GROUND } from "../../world/level";
import { AMBER, MOSS, RUNOFF, boxAt, random, sunk } from "../../world/place";
import { type Shape, part } from "../../world/shapes";

const NAME = "hillside-homes";
const UP = new Vector3(0, 1, 0);
/** The hill under the homes lies in line with the ordinary one on both sides. */
const SLOPE = 0.8;
const HILL_FOOT = 116;
const hillAt = (x: number) => GROUND - 1.5 + (x - HILL_FOOT) * SLOPE;
/** How far up the hill goes. The ridge dips behind the homes and rises again down the estuary, until it is as high as the ordinary one. */
const ridgeAt = (z: number) => HILL_FOOT + 134 + (48.5 - z / 2 - 134) * smooth(-6, -48, z);
const smooth = (from: number, to: number, at: number) => {
  const t = Math.min(1, Math.max(0, (at - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

/** A gully between the homes, cut into the hill and laid out as terraces. The swing on the goods cable goes up through it. */
const GULLY = { from: -65, to: -57.5, deep: 4.2, top: 35.5 };
/** The land lies in strips this deep, from here towards the sea, and each has its own ridge. */
const [STRIPS, DEEP] = [-17.5, 2.5];
const stripAt = (z: number) => {
  const from = STRIPS - DEEP * Math.floor((STRIPS - z) / DEEP);
  const cut = from <= GULLY.to && from > GULLY.from ? GULLY.deep : 0;
  return { cut, ridge: ridgeAt(cut ? (GULLY.from + GULLY.to) / 2 : from - DEEP / 2) };
};
/** Which way the hill faces, on both sides of the ridge alike. */
const FACING = new Vector3(SLOPE, 1, 0);
/** How high a tree stands on the land at a spot, on either side of the ridge. */
const rooted = (name: string, x: number, z: number, scale: number) => {
  const { cut, ridge } = stripAt(z);
  return (x < ridge ? hillAt(x) - cut : hillAt(2 * ridge - x)) - sunk(name, scale, FACING);
};
/** Where the slope behind the ridge is level with the top of the gully. */
const BEHIND = 2 * ridgeAt((GULLY.from + GULLY.to) / 2) - HILL_FOOT - (GULLY.top - hillAt(HILL_FOOT)) / SLOPE;

/** What fits in a hole in a wall: how wide and high it is, and how far over the floor it starts. */
const FILLS: Record<string, { wide: number; high: number; sill: number; open?: boolean }> = {
  parlor: { wide: 5.4, high: 2.7, sill: 0.05 },
  tall: { wide: 2.6, high: 2.5, sill: 0.05 },
  kitchen: { wide: 2.8, high: 1.5, sill: 0.95 },
  bedroom: { wide: 1.7, high: 1.7, sill: 0.8 },
  "loggia-0": { wide: 4.8, high: 2.65, sill: 0, open: true },
  "loggia-1": { wide: 4.8, high: 2.65, sill: 0, open: true },
  "door-teal": { wide: 1.12, high: 2.24, sill: 0 },
  "door-blue": { wide: 1.12, high: 2.24, sill: 0 },
};
type Fill = keyof typeof FILLS;
/** A hole in a front, `at` meters to the right of its middle. */
type Hole = [fill: Fill, at: number];
type Home = {
  /** The middle of the front, at the lowest floor. */
  x: number; y: number; z: number;
  wide: number; deep?: number;
  /** The way the front looks, as an angle away from the valley. */
  turn?: number;
  floors: Hole[][];
  high?: number;
  /** How far the wall goes down under the lowest floor. Without it, down into the hill. */
  base?: number;
  roof?: "wall" | "rail" | "garden" | "bare";
  walls?: string;
  /** Shutters beside the loggias. */
  shutters?: boolean;
};

const VALLEY = -Math.PI / 2;
const THICK = 0.3;
/** The soil beside the top steps. */
const HIGH_WALL = 17.05;

function createMason({ build, trim, put, solid, mark, light }: Tools, roll: () => number) {
  /** A corner of the world of its own: `u` runs to the right along a front, `w` out from it. */
  const corner = (x: number, y: number, z: number, turn: number) => {
    const q = new Quaternion().setFromAxisAngle(UP, turn);
    const point = (u: number, v: number, w: number) => new Vector3(u, v, w).applyQuaternion(q).add(new Vector3(x, y, z));
    return {
      point, turn,
      /** A box given by its top. */
      box: (u: number, top: number, w: number, wide: number, high: number, deep: number): Box => ({ center: point(u, top - high / 2, w), half: new Vector3(wide / 2, high / 2, deep / 2), turn: q, surface: "cast" }),
      put: (name: string, u: number, v: number, w: number, more = 0, scale = 1) => {
        const at = point(u, v, w);
        put(`${NAME}-${name}`, { x: at.x, y: at.y, z: at.z, turn: turn + more, scale });
      },
      mark: (cell: number, u: number, v: number, w: number, wide: number, high: number, more = 0) => {
        const at = point(u, v, w);
        mark(cell, at.x, at.y, at.z, wide, high, turn + more);
      },
      light: (u: number, v: number, w: number, reach: number, color: number[], power: number) => {
        const at = point(u, v, w);
        light(at.x, at.y, at.z, reach, color, power);
      },
    };
  };
  /** A bar from one point to another. */
  const barOf = (a: Vector3, b: Vector3, wide: number, high = wide): Box => ({
    center: a.clone().add(b).multiplyScalar(0.5), half: new Vector3(wide / 2, high / 2, a.distanceTo(b) / 2),
    turn: new Quaternion().setFromRotationMatrix(new Matrix4().lookAt(b, a, UP)), surface: "homes_iron",
  });
  const lift = (p: Vector3, up: number) => p.clone().setY(p.y + up);
  /** An iron guard along the line from `a` to `b`, which may slope. */
  const rail = (a: Vector3, b: Vector3, high = 1.05, apart = 0.13) => {
    const long = Math.hypot(b.x - a.x, b.z - a.z);
    trim("homes_iron", barOf(lift(a, high), lift(b, high), 0.055), barOf(lift(a, 0.12), lift(b, 0.12), 0.035));
    const posts = Math.max(1, Math.round(long / 1.7));
    for (let i = 0; i <= posts; i++) {
      const p = a.clone().lerp(b, i / posts);
      trim("homes_iron", boxAt(p.x, p.y + high, p.z, 0.05, high, 0.05), boxAt(p.x, p.y + 0.02, p.z, 0.14, 0.02, 0.14));
    }
    const bars = Math.round(long / apart);
    for (let i = 1; i < bars; i++) {
      const p = a.clone().lerp(b, i / bars);
      trim("homes_iron", boxAt(p.x, p.y + high, p.z, 0.018, high - 0.1, 0.018));
    }
    solid.push({ ...barOf(lift(a, high / 2 + 0.02), lift(b, high / 2 + 0.02), 0.06, high), surface: "homes_iron" });
  };
  /** Rain leaves streaks under every ledge, and moss where it stops. `long` is along the wall. */
  const weather = (c: ReturnType<typeof corner>, u: number, top: number, w: number, long: number, high: number, more = 0, much = 1, holes: Hole[] = []) => {
    const open = (at: number, wide: number) => holes.some(([fill, middle]) => Math.abs(at - middle) < (FILLS[fill].wide + wide) / 2);
    const along = more ? (at: number): [number, number] => [u, w + at] : (at: number): [number, number] => [u + at, w];
    for (let at = -long / 2 + 0.3 + roll(); at < long / 2 - 0.2; at += (1.4 + roll() * 2.8) / much) {
      const across = 0.6 + roll() * 1.1;
      const down = Math.min(high, open(at, across) ? 0.18 : 1.2 + roll() * 2.4);
      const [x, z] = along(at);
      c.mark(RUNOFF, x, top - down / 2, z, across, down, more);
    }
    // Only where the wall meets a floor.
    if (high < 2.7) for (let at = -long / 2 + 0.4 + roll(); at < long / 2 - 0.4; at += 1 + roll() * 3) {
      if (open(at, 1.4)) continue;
      const [x, z] = along(at);
      c.mark(MOSS, x, top - high + 0.14, z, 0.6 + roll() * 1.1, 0.3, more);
    }
  };

  /** Low planting along an edge: shrubs of many kinds, and creepers that hang over it. */
  const plant = (c: ReturnType<typeof corner>, from: number, to: number, y: number, w: number, near: boolean, hang = 0.5) => {
    for (let u = from + 0.5; u < to - 0.3; u += 0.8 + roll() * 0.7) {
      if (!near) {
        if (roll() < 0.45) {
          const at = c.point(u, y, w - 0.3);
          put("bush", { x: at.x, y: at.y, z: at.z, turn: c.turn + roll() * 0.4, scale: 0.95 + roll() * 0.75 });
        }
        continue;
      }
      const kind = roll();
      if (kind < 0.7) c.put(kind < 0.55 ? "bush" : kind < 0.6 ? "bush-pink" : "lavender", u, y - 0.05, w - 0.45, roll() * 6, 0.6 + roll() * 0.5);
      if (roll() < hang) c.put("spill", u, y + 0.02, w, (roll() - 0.5) * 0.2, 0.7 + roll() * 0.5);
    }
  };

  /** A small window on a side wall, with a sill under it. `v` is its lower edge. */
  const pane = (c: ReturnType<typeof corner>, u: number, v: number, wide = 1.1, high = 1.3, lit = true) => {
    trim(lit ? "window" : "glass", c.box(u, v + high - 0.01, 0.02, wide, high - 0.02, 0.04));
    for (const s of [-1, 0, 1]) trim("frame", c.box(u + (s * wide) / 2, v + high, 0.05, 0.06, high, 0.08));
    for (const up of [0.06, high]) trim("frame", c.box(u, v + up, 0.05, wide, 0.06, 0.08));
    trim("cast", c.box(u, v, 0.1, wide + 0.3, 0.1, 0.24), c.box(u, v + high + 0.18, 0.12, wide + 0.4, 0.12, 0.3));
  };
  /** A rain pipe down a wall, held by rings. */
  const pipe = (c: ReturnType<typeof corner>, u: number, top: number, bottom: number) => {
    trim("zinc", c.box(u, top, 0.12, 0.11, top - bottom, 0.11), c.box(u, top + 0.08, 0.14, 0.34, 0.24, 0.26));
    for (let v = top - 0.7; v > bottom; v -= 1.6) trim("homes_iron", c.box(u, v, 0.1, 0.19, 0.06, 0.17));
  };
  /** A wall that faces the gully: windows in rows, pipes, ledges and what grows on it. */
  const flank = (c: ReturnType<typeof corner>, wide: number, top: number, bottom: number, ground: (u: number) => number, green = 0.6) => {
    for (let v = top - 2.4; v > bottom; v -= 3.1) {
      trim("cast", c.box(0, v + 2.35, 0.05, wide, 0.16, 0.14));
      for (let u = -wide / 2 + 1.2 + roll(); u < wide / 2 - 0.9; u += 2.1 + roll() * 1.6) if (v > ground(u) + 0.7 && roll() < 0.72) pane(c, u, v, roll() < 0.3 ? 0.7 : 1.2, 1.35, roll() < 0.22);
    }
    const at = (roll() < 0.5 ? -1 : 1) * (wide / 2 - 0.45);
    pipe(c, at, top - 0.2, Math.max(bottom, ground(at)));
    for (let u = -wide / 2 + 0.7; u < wide / 2 - 0.4; u += 1.3 + roll()) if (roll() < green) c.put("spill", u, top + 0.02, 0.05, 0, 0.9 + roll() * 0.7);
    weather(c, 0, top - 0.2, 0.012, wide, Math.min(6, top - bottom), 0, 0.8);
  };

  /** One home: walls with holes, rooms behind them, and something on the roof. `near` decides how much is made of it. */
  const home = ({ x, y, z, wide, deep = 7, turn = 0, floors, high = 3.2, base, roof = "wall", walls = "cast", shutters }: Home, near = true) => {
    const c = corner(x, y, z, VALLEY + turn);
    const wall = (...boxes: Box[]) => build(walls, ...boxes);
    // The lowest corner decides, or the downhill side would hang in the air.
    const lowest = Math.min(...[-1, 1].flatMap((s) => [0, -deep].map((w) => hillAt(c.point((s * wide) / 2, 0, w).x))));
    const down = base ?? Math.max(1, y - lowest + 0.5);
    build("drystone", c.box(0, -0.25, -deep / 2, wide - 0.06, down - 0.25, deep - 0.06));
    if (near) weather(c, 0, -0.25, -0.03, wide, Math.min(4, down - 0.3));
    floors.forEach((holes, floor) => {
      const at = floor * high;
      // The floor sticks out a little, so the rain drips off it.
      wall(c.box(0, at, -deep / 2 + 0.05, wide, 0.27, deep + 0.1));
      const clear = high - 0.27;
      let left = -wide / 2;
      for (const [fill, u] of [...holes].sort((a, b) => a[1] - b[1])) {
        const { wide: w, high: h, sill, open } = FILLS[fill];
        const from = u - w / 2;
        if (from - left > 0.02) wall(c.box((left + from) / 2, at + clear, -THICK / 2, from - left, clear, THICK));
        if (sill > 0.1) {
          wall(c.box(u, at + sill, -THICK / 2, w, sill, THICK));
          trim("cast", c.box(u, at + sill + 0.03, -0.05, w + 0.16, 0.08, 0.3));
        }
        if (clear - sill - h > 0.01) wall(c.box(u, at + clear, -THICK / 2, w, clear - sill - h, THICK));
        const furnished = near || (z > -85 && roll() < 0.22);
        if (furnished) c.put(fill, u, at + sill, 0);
        else {
          // The curtains sit just inside the frame, in front of the room.
          const back = open ? -1.6 : -0.2;
          const lit = z <= -85 && roll() < 0.2;
          if (lit || roll() < 0.38) {
            const cloth = w * (0.12 + roll() * 0.24);
            for (const side of [-1, 1]) {
              const edge = u + side * w / 2;
              const fold = (i: number) => c.point(edge - side * cloth * i / 4, at + sill + h / 2, back + (i % 2 ? 0.075 : 0.03));
              for (let i = 0; i < 4; i++) trim("linen", barOf(fold(i), fold(i + 1), 0.012, h - 0.08));
            }
          }
          trim(lit ? "window" : "glass", c.box(u, at + sill + h - 0.01, back, w, h - 0.02, 0.04));
          const bars = Math.round(w / 0.9);
          for (let i = 0; i <= bars; i++) trim("frame", c.box(u + (i / bars - 0.5) * (w - 0.07), at + sill + h, back + 0.12, 0.07, h, 0.07));
          for (const v of [0.07, h * 0.3, h]) trim("frame", c.box(u, at + sill + v, back + 0.12, w, 0.06, 0.07));
        }
        if (open) {
          rail(c.point(from, at, -0.12), c.point(from + w, at, -0.12), 0.95, near ? 0.13 : 0.65);
          wall(c.box(u, at + clear, furnished ? -2.75 : -1.75, w + 0.7, clear, 0.2));
          if (shutters && near) for (const s of [-1, 1]) c.put("shutter", u + s * (w / 2 + 0.01), at + 0.02, 0.05, s < 0 ? Math.PI : 0);
        } else solid.push({ ...c.box(u, at + sill + h, -0.16, w, h, 0.1), surface: "glass" });
        if (near && !fill.startsWith("door")) c.light(u, at + sill + h * 0.6, open ? -0.8 : 1.1, 6, AMBER, open ? 0.12 : 0.4);
        left = u + w / 2;
      }
      wall(c.box((left + wide / 2) / 2, at + clear, -THICK / 2, wide / 2 - left, clear, THICK));
      for (const s of [-1, 1]) wall(c.box(s * (wide / 2 - THICK / 2), at + clear, -(deep + THICK) / 2, THICK, clear, deep - THICK));
      wall(c.box(0, at + clear, -(deep + 3.8) / 2, wide - THICK * 2, clear, Math.max(0.3, deep - 3.8)));
    });
    const top = floors.length * high;
    wall(c.box(0, top, -deep / 2 + 0.06, wide + 0.12, 0.3, deep + 0.24));
    weather(c, 0, top - 0.3, 0.012, wide, 2.6, 0, near ? 1 : 0.55, floors.at(-1));
    if (near) {
      for (const s of [-1, 1]) weather(c, s * (wide / 2 + 0.012), top - 0.3, -deep / 2, deep, Math.min(6, top + 1), (s * Math.PI) / 2, 0.8);
    } else pipe(c, wide / 2 - 0.18, top - 0.1, -0.12);
    const edge = roof === "wall" ? 0.75 : roof === "garden" ? 0.42 : 0;
    if (edge) {
      wall(c.box(0, top + edge, 0, wide + 0.12, edge, 0.22));
      for (const s of [-1, 1]) wall(c.box(s * (wide / 2 - 0.05), top + edge, -deep / 2, 0.22, edge, deep - 0.2));
    }
    if (roof === "bare") {
      // A low kerb keeps the rain from running down the walls.
      for (const w of [-0.1, -deep + 0.22]) trim("cast", c.box(0, top + 0.12, w, wide - 0.2, 0.18, 0.24));
      for (const s of [-1, 1]) trim("cast", c.box(s * (wide / 2 - 0.22), top + 0.12, -deep / 2 + 0.06, 0.24, 0.18, deep - 0.56));
    }
    if (roof === "garden") {
      build("soil", c.box(0, top + 0.3, -0.75, wide - 0.2, 0.3, 1.3));
      wall(c.box(0, top + edge, -1.47, wide - 0.2, edge, 0.16));
      plant(c, -wide / 2, wide / 2, top + 0.4, 0.08, near, 0.75);
    } else if (roof === "wall") plant(c, -wide / 2, wide / 2, top + 0.75, 0.1, near, 0.35);
    if (roof === "rail" || (roof === "garden" && near)) {
      const lip = top + edge;
      const [a, b] = [-wide / 2 + 0.05, wide / 2 - 0.05];
      rail(c.point(a, lip, 0), c.point(b, lip, 0), roof === "rail" ? 1.05 : 0.65, near ? 0.13 : 0.65);
      if (roof === "rail") for (const u of [a, b]) rail(c.point(u, lip, 0), c.point(u, lip, -deep + 0.3), 1.05, near ? 0.13 : 0.65);
    }
    return c;
  };

  /** A flight of steps down from the middle of a landing's edge. `way` is the angle it goes down along, and `body` how deep the concrete under it is. */
  const flight = (x: number, y: number, z: number, way: number, steps: number, { wide = 1.7, rise = 0.17, tread = 0.26, body = 2, walls = "" }) => {
    const c = corner(x, y, z, way);
    for (let k = 0; k < steps; k++) {
      const top = -(k + 1) * rise;
      trim("steps", c.box(0, top + 0.014, (k + 0.5) * tread + 0.02, wide, 0.06, tread + 0.04));
      trim("nosing", c.box(0, top + 0.022, (k + 1) * tread + 0.03, wide, 0.05, 0.05));
      trim("cast", c.box(0, top - 0.06, (k + 0.5) * tread, wide, rise + 0.3, tread));
      build("cast", c.box(0, top - rise - 0.2, (k + 0.5) * tread, wide, body, tread));
    }
    const [run, fall] = [steps * tread, steps * rise];
    /** A bar that follows the steps. */
    const slant = (u: number, over: number, thick: number, high: number): Box => barOf(c.point(u, over - high / 2, 0), c.point(u, over - high / 2 - fall, run), thick, high);
    solid.push({ ...slant(0, 0.02, wide, 0.3), surface: "stair" });
    // Walls with a sloping top, on the left, on the right or both.
    for (const [side, s] of [["l", -1], ["r", 1]] as const) {
      if (!walls.includes(side)) continue;
      const u = s * (wide / 2 + 0.13);
      for (let k = 0; k < steps; k++) build("cast", c.box(u, 0.86 - (k + 1) * rise, (k + 0.5) * tread, 0.26, 0.9 + body, tread));
      build("cast", slant(u, 1, 0.32, 0.26));
      if (walls.includes("h")) {
        const hand = (w: number, up: number) => c.point(u - s * 0.22, up - (w / tread) * rise, w);
        trim("homes_iron", barOf(hand(-0.1, 0.8), hand(run + 0.1, 0.8), 0.045));
        for (const t of [0.15, 0.5, 0.85]) trim("homes_iron", barOf(hand(run * t, 0.78), c.point(u, 0.7 - fall * t, run * t), 0.025));
      }
    }
    return c;
  };
  /** A small lamp let into a wall, to light the steps. */
  const stepLamp = (c: ReturnType<typeof corner>, u: number, v: number, w: number, power = 0.8) => {
    trim("homes_iron", c.box(u, v + 0.11, w + 0.02, 0.26, 0.24, 0.05));
    trim("lamp", c.box(u, v + 0.075, w + 0.035, 0.17, 0.16, 0.05));
    c.light(u, v, w + 0.4, 5, AMBER, power);
  };
  return { corner, barOf, rail, weather, plant, home, flight, stepLamp, flank, pane };
}

/** The foot of the house below the lookout, where two more families live. Their doors open onto a yard of their own above the slope,
 * and a third door leads from the back of the house into the garden, `soil` high, with a path through it at `path`. */
function layFoot(tools: Tools, yard: number, soil: number, path: number) {
  const { build, trim, put } = tools;
  const { corner, barOf, rail, weather, flight, pane } = createMason(tools, random(53));
  const front = corner(140.03, 0, -23.9, VALLEY);
  const [south, north, edge] = [-28.7, -19, 137.4];
  const slab = (x0: number, x1: number, z0: number, z1: number, top: number, foot: number, surface = "cast") => boxAt((x0 + x1) / 2, top, (z0 + z1) / 2, x1 - x0, top - foot, z1 - z0, surface);
  build("drystone", slab(edge, 140.1, south, north, yard - 0.12, hillAt(edge) - 1.2));
  build("steps", slab(edge - 0.1, 140.1, south - 0.05, north + 0.05, yard, yard - 0.14));
  // Steps lead down along the wall to the slope.
  flight(139.2, yard, south, Math.PI, 7, { wide: 1.4, tread: 0.28, body: 1.6 });
  rail(new Vector3(edge, yard, north), new Vector3(edge, yard, south), 1, 0.3);
  rail(new Vector3(edge, yard, north), new Vector3(139.9, yard, north), 1, 0.3);
  rail(new Vector3(edge, yard, south), new Vector3(138.4, yard, south), 1, 0.3);

  // The doors and windows of the lowest two floors, with a string course between them.
  for (const v of [yard + 3.05, yard + 6.2]) trim("cast", front.box(0, v, 0.05, 9.7, 0.16, 0.14));
  front.put("door-teal", -3.3, yard + 0.05, 0.24);
  front.put("door-blue", 2.75, yard + 0.05, 0.24);
  pane(front, -0.9, yard + 1.05, 1.5, 1.25, true);
  pane(front, 0.7, yard + 1.2, 0.7, 1.05, false);
  for (const [u, lit] of [[-3.3, false], [-1.1, true], [3.2, false]] as const) pane(front, u, yard + 4.1, 1.2, 1.35, lit);
  // One window has been bricked up. Its sill and lintel are still there.
  trim("brick_red", front.box(1.1, yard + 5.45, 0, 1.2, 1.35, 0.05));
  trim("cast", front.box(1.1, yard + 4.1, 0.1, 1.5, 0.1, 0.24), front.box(1.1, yard + 5.63, 0.12, 1.6, 0.12, 0.3));
  // The corner toward the woods has sunk. Iron ties go through the house, and a buttress props it up.
  for (const [u, v] of [[-4.2, 3.35], [0, 3.35], [4.35, 6.6], [2.2, 6.6]]) for (const s of [-1, 1]) trim("homes_iron", barOf(front.point(u - 0.2, yard + v + s * 0.2, 0.05), front.point(u + 0.2, yard + v - s * 0.2, 0.05), 0.07, 0.04));
  [[5.2, 0.3], [3.6, 0.62], [1.8, 0.95]].forEach(([top, out], i) => {
    build("drystone", front.box(4.35, yard + top, out / 2 - 0.02, 0.84 + i * 0.06, top + 0.3, out));
    trim("cast", front.box(4.35, yard + top + 0.08, out / 2, 0.94 + i * 0.06, 0.1, out + 0.08));
  });
  weather(front, 0, yard + 6.1, 0.014, 9.4, 2.4, 0, 0.7);
  weather(corner(edge, yard, (south + north) / 2, VALLEY), 0, -0.14, 0.014, 9.4, 2.4, 0, 0.8);

  // They sit by the doors in the evening, and grow what they can in pots.
  const bench = front.point(-0.95, yard, 0.04);
  put("bench", { x: bench.x, y: bench.y, z: bench.z, turn: front.turn });
  front.put("wall-lamp", -2.35, yard + 1.95, 0);
  front.light(-2.35, yard + 1.9, 0.55, 6, AMBER, 0.9);
  front.put("climber", 1.62, yard, 0.03);
  front.put("tomatoes", 0.6, yard, 2.2, 1);
  front.put("tomatoes", -0.5, yard, 2.25, 4, 0.85);
  for (const [u, w, size] of [[-4.25, 0.4, 1.25], [3.6, 0.35, 1], [-2.45, 0.35, 0.8], [1.5, 2.25, 1.1]]) front.put("potted", u, yard, w, u * 3, size);
  for (const u of [-1.6, 2.6, 4.1]) front.put("spill", u, yard + 0.02, 2.75, 0, 0.75 + Math.abs(u) * 0.08);

  // At the back, flagstones cross the garden from the landing of the stair to a low door.
  const back = corner(path, soil + 0.36, -28.77, Math.PI);
  back.put("door-blue", 0, 0, 0.24);
  trim("steps", back.box(0, -0.14, 0.62, 1.3, 0.3, 0.42));
  for (let i = 0; i < 6; i++) trim("steps", boxAt(path + 0.14 * Math.sin(i * 2.4), soil + 0.085, -29.95 - i * 0.6, 0.66 + 0.1 * Math.sin(i * 1.7), 0.12, 0.44 + 0.05 * Math.cos(i * 3.1)));
  back.put("climber", 1.55, -0.34, 0.03, 0, 0.95);
  back.put("climber", -1.75, -0.34, 0.03, 0, 1.05);
  pane(back, -1.5, 3.35, 1.1, 1.2, true);
}

function layOut(tools: Tools) {
  const { build, trim, put, light, vents, hold, solid } = tools;
  const roll = random(41);
  const { corner, barOf, rail, weather, plant, home, flight, stepLamp, flank } = createMason(tools, roll);
  const mine = (name: string, x: number, y: number, z: number, turn = 0, scale = 1) => put(`${NAME}-${name}`, { x, y, z, turn, scale });
  const at = (x: number, y: number, z: number) => new Vector3(x, y, z);
  /** A block of concrete between two corners on the map, from the hill up to `top`. */
  const block = (x0: number, x1: number, z0: number, z1: number, top: number, foot = hillAt(x0) - 1) => build("cast", boxAt((x0 + x1) / 2, top, (z0 + z1) / 2, x1 - x0, top - foot, z1 - z0));
  /** Flagstones on top of one, no two the same. */
  const paved = (x0: number, x1: number, z0: number, z1: number, top: number) => {
    trim("soil", boxAt((x0 + x1) / 2, top + 0.008, (z0 + z1) / 2, x1 - x0 - 0.04, 0.02, z1 - z0 - 0.04));
    const cuts = (from: number, to: number) => {
      const many = Math.max(1, Math.round((to - from) / 0.95));
      return Array.from({ length: many + 1 }, (_, i) => from + ((to - from) * (i + (i && i < many ? (roll() - 0.5) * 0.4 : 0))) / many);
    };
    const rows = cuts(z0, z1);
    for (let i = 1; i < rows.length; i++) {
      const joints = cuts(x0, x1);
      for (let k = 1; k < joints.length; k++) trim("steps", boxAt((joints[k - 1] + joints[k]) / 2, top + 0.012 + roll() * 0.008, (rows[i - 1] + rows[i]) / 2, joints[k] - joints[k - 1] - 0.015, 0.05, rows[i] - rows[i - 1] - 0.015));
    }
  };
  /** A bed of soil behind a low wall, from the hill up. The wall stands 0.35 m over the soil. */
  const bed = (x0: number, x1: number, z0: number, z1: number, soil: number, foot?: number) => {
    block(x0, x1, z0, z1, soil, foot);
    trim("soil", boxAt((x0 + x1) / 2, soil + 0.02, (z0 + z1) / 2, x1 - x0 - 0.2, 0.06, z1 - z0 - 0.2));
    for (const z of [z0 + 0.1, z1 - 0.1]) build("cast", boxAt((x0 + x1) / 2, soil + 0.35, z, x1 - x0, 0.36, 0.2));
    build("cast", boxAt(x0 + 0.1, soil + 0.35, (z0 + z1) / 2, 0.2, 0.36, z1 - z0));
    weather(corner(x0, soil, (z0 + z1) / 2, VALLEY), 0, 0.3, 0.012, z1 - z0, 3);
  };
  const KINDS = ["bush", "bush", "bush", "bush", "lavender", "bush-pink"];
  /** Fills a bed with shrubs, apart from a strip around `path` if one leads through it. */
  const grow = (x0: number, x1: number, z0: number, z1: number, y: number, count: number, size = 1, kinds = KINDS, path?: number) => {
    for (let i = 0; i < count; i++) {
      const [kind, x, z, turn, scale] = [kinds[Math.floor(roll() * kinds.length)], x0 + roll() * (x1 - x0), z0 + roll() * (z1 - z0), roll() * 6, size * (0.7 + roll() * 0.6)];
      if (path === undefined || Math.abs(x - path) > 1.15) mine(kind, x, y - 0.05, z, turn, scale);
    }
  };

  // ---------------------------------------------------------------- the land
  {
    for (let z = STRIPS; z > -172; z -= DEEP) {
      const { cut, ridge } = stripAt(z);
      const whole = ((ridge - HILL_FOOT) * Math.hypot(1, SLOPE)) / 2;
      // Up from the street, and down again behind the ridge.
      for (const way of [1, -1]) {
        const turn = new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), way * Math.atan(SLOPE));
        // Behind the ridge the ground starts level with the lookout at the top of the gully.
        const back = way < 0 && cut > 0;
        const long = back ? whole - ((BEHIND - ridge) * Math.hypot(1, SLOPE)) / 2 : whole;
        build("hillside", { center: at(way * long, -20, 0).applyQuaternion(turn).add(at(way > 0 ? HILL_FOOT : 2 * ridge - HILL_FOOT, GROUND - 1.5 - (back ? 0 : cut), z - DEEP / 2)), half: at(long, 20, DEEP / 2), turn, surface: "hillside" });
      }
    }
  }

  // ---------------------------------------------------------------- the top landing and its door
  const DOOR = 17.4;
  const LIP = -37.3;
  const teal = home({ x: 155.9, y: DOOR + 0.025, z: -34.79, wide: 8.4, turn: -0.3, floors: [[["door-teal", -2.35], ["kitchen", -0.3], ["tall", 2.45]]], roof: "rail", walls: "cast_damp", base: 1.2 });
  block(156.4, 163, -39, -28, DOOR - 0.3);
  plant(teal, -2, 4.1, 3.25, 0.1, true, 0.7);
  teal.put("spill", -4.0, 3.24, 0.06, 0, 0.8);
  teal.put("wall-lamp", -3.5, 2.12, 0, 0, 1.2);
  teal.light(-3.5, 2.05, 0.56, 7, AMBER, 0.95);
  weather(teal, 1.4, 3.2, 0.014, 5.4, 2.6, 0, 2.2, [["kitchen", -0.3], ["tall", 2.45]]);
  weather(teal, -3.4, 3.2, 0.014, 1.6, 2.6, 0, 3);
  teal.put("climber", -1.3, 0.02, 0.02);
  // The steps begin in front of the washing, so the landing goes further out on both sides of them.
  block(153, 157, LIP, -28.4, DOOR, DOOR - 1.4);
  block(153, 157, LIP, LIP + 0.35, DOOR, 9);
  paved(153, 157, LIP, -28.4, DOOR);
  block(155.3, 157, -38.1, LIP, DOOR, 9);
  paved(155.3, 157, -38.1, LIP, DOOR);
  block(153, 153.5, -38.6, LIP, DOOR, 9);
  // White flowers grow along the edge, and an iron guard stands outside them.
  build("cast", boxAt(152.65, DOOR + 0.12, -34.6, 0.75, 1.2, 4.6));
  trim("soil", boxAt(152.65, DOOR + 0.13, -34.6, 0.55, 0.04, 4.4));
  mine("bush", 152.6, DOOR + 0.1, -35.9, 2, 0.5);
  mine("lavender", 152.6, DOOR + 0.1, -34.9, 1.6);
  mine("hydrangea", 152.62, DOOR + 0.05, -33.6, 1.6);
  rail(at(152.3, DOOR + 0.12, -32.4), at(152.3, DOOR + 0.12, -36.9), 0.8);
  rail(at(153.06, DOOR, -28.4), at(153.06, DOOR, -32.4));
  bed(151.6, 153.1, -39.1, -37.8, DOOR + 0.1, 9);
  mine("hydrangea", 152.45, DOOR + 0.12, -38.3, 0.1, 1.05);
  mine("hydrangea", 152.2, DOOR + 0.08, -38.75, 2.9, 0.95);
  weather(corner(152.35, DOOR, -37.8, 0), 0, 0.45, 0.012, 1.4, 0.45);
  rail(at(155.34, DOOR, -38.06), at(156.9, DOOR, -38.06));
  // Beside the steps the garden wall is as high as the landing.
  bed(155.3, 158.2, -41.3, -38.1, HIGH_WALL, 9);
  grow(155.9, 157.8, -40.9, -38.8, HIGH_WALL, 7, 0.8);
  mine("lavender", 155.65, HIGH_WALL, -39.6, 1.5, 0.9);
  mine("tomatoes", 156.4, DOOR, -37.74, 0.4);
  mine("potted", 155.95, DOOR, -37.72, 1, 1.05);
  mine("post-near", 153.3, DOOR, -38.35);
  mine("post-far", 156.8, DOOR - 0.3, -38.75);
  mine("washing-near", 153.3, DOOR + 2.18, -38.35, 0.115);

  // ---------------------------------------------------------------- the stair down
  const [HIGH, MID, LOW, LANE] = [0, 2.04, 4.08, 6.12].map((down) => DOOR - 0.85 - down);
  flight(154.4, DOOR, LIP, Math.PI, 5, { wide: 1.8, tread: 0.42, body: 4 });
  block(153, 155.3, -41.1, -39.4, HIGH, 9);
  paved(153, 155.3, -41.1, -39.4, HIGH);
  // The wall behind it carries the hand rail and the lamps.
  block(153, 155.4, -41.4, -41.1, HIGH + 0.95, 9);
  build("cast", boxAt(154.2, HIGH + 1, -41.25, 2.6, 0.1, 0.38));
  // The hand rail follows the steps down the garden wall, and goes on along the wall behind them.
  const hand = [at(155.2, DOOR + 0.92, -38), at(155.2, HIGH + 0.8, -39.45), at(155.2, HIGH + 0.8, -40.98)];
  for (let i = 1; i < hand.length; i++) trim("homes_iron", barOf(hand[i - 1], hand[i], 0.05));
  for (const [y, z] of [[DOOR + 0.5, -38.5], [HIGH + 0.8, -39.6], [HIGH + 0.8, -40.7]]) trim("homes_iron", boxAt(155.26, y, z, 0.13, 0.04, 0.04));
  const behind = corner(154.15, HIGH, -41.1, 0);
  stepLamp(behind, 0, 0.55, 0, 1);
  weather(behind, 0, 0.9, 0.012, 2.2, 0.88);
  trim("homes_iron", boxAt(154.15, HIGH + 0.8, -40.98, 2.3, 0.045, 0.045));
  flight(153, HIGH, -40.25, VALLEY, 12, { walls: "lh", body: 5 });
  stepLamp(corner(150.6, MID, -41.1, 0), 0, 0.75, 0, 0.8);
  weather(corner(151.4, MID, -39.4, 0), 0, -0.3, 0.012, 2.8, 3);
  // Open towards the valley, so the steps show from the roofs.
  for (const [a, b] of [[at(153, HIGH, -39.46), at(149.88, MID, -39.46)], [at(149.88, MID, -39.46), at(148.6, MID, -39.46)], [at(148.6, MID, -39.46), at(145.48, LOW, -39.46)]]) rail(a, b, 1);
  block(148.6, 149.9, -41.1, -39.4, MID);
  paved(148.6, 149.9, -41.1, -39.4, MID);
  build("cast", boxAt(149.24, MID + 0.98, -41.25, 1.36, 4, 0.3));
  weather(corner(147.2, LOW, -39.4, 0), 0, -0.3, 0.012, 2.8, 3);
  flight(148.6, MID, -40.25, VALLEY, 12, { walls: "l", body: 5 });
  block(143.1, 145.5, -41.5, -39.2, LOW);
  paved(143.1, 145.5, -41.5, -39.2, LOW);
  rail(at(143.2, LOW, -41.4), at(143.2, LOW, -39.3));
  flight(144.4, LOW, -39.2, 0, 12, { walls: "", body: 6 });
  for (const x of [143.5, 145.3]) rail(at(x, LOW, -39.2), at(x, LOW - 2.04, -36.08));
  block(137, 146, -36.1, -33.6, LANE);
  paved(137, 146, -36.1, -33.6, LANE);
  rail(at(137.05, LANE, -33.7), at(137.05, LANE, -36));
  rail(at(139.5, LANE, -36.05), at(143.4, LANE, -36.05));
  rail(at(145.95, LANE, -33.7), at(145.95, LANE, -36));
  // What lies between the stair and the houses is garden too, so nobody falls into a hole.
  bed(146, 150.5, -39.1, -33.6, LANE - 1.3);
  grow(146.8, 150, -38.4, -34.2, LANE - 1.3, 9, 0.9);
  block(150.4, 153.1, -39.2, -37.7, 12.9);
  block(139.4, 146.1, -39.3, -36, 8.4);
  block(139.4, 143.3, -41.5, -39.2, 8.4);
  bed(158, 162, -46.1, -38.5, HIGH_WALL - 0.4, 8);
  for (const [x, z] of [[158.9, -44.6], [159, -42.4], [160.3, -43.6], [159.2, -40.4]]) mine("bush", x, HIGH_WALL - 0.45, z, x * z, 1);
  // Shrubs have seeded themselves where the street ends against the hill.
  for (const [x, z, size] of [[119.2, -118.2, 0.9], [120.6, -117.1, 1.2], [122.3, -114.2, 1.4], [120.1, -113.6, 0.8], [123.4, -117.8, 1.5]]) mine("bush", x, hillAt(x) - 0.05, z, x * z, size);
  paved(139.4, 146, -39.3, -36.1, 8.4);
  paved(139.4, 143.2, -41.4, -39.3, 8.4);
  mine("bush", 141, 8.4, -37.6, 1, 1);
  mine("potted", 142.6, 8.4, -36.6, 2, 1.2);

  // ---------------------------------------------------------------- the house with the tall windows, under the landing
  const glazed = home({ walls: "limestone", x: 150.5, y: 12.9, z: -32.4, wide: 10.8, deep: 8, floors: [[["tall", -3.55], ["parlor", 1.15]]], roof: "garden" });
  glazed.put("wisteria", -1.9, 3.6, 0.15);
  glazed.put("bush-white", -4.7, 3.3, 0.1, 0, 1.0);
  glazed.put("bush-white", -3.9, 3.35, -0.2, 2, 0.8);
  build("cast", glazed.box(0, -0.02, 0.75, 10.8, 7.98, 1.5));
  weather(glazed, 0, -0.05, 1.512, 10.8, 3);
  rail(glazed.point(-5.3, 0, 1.42), glazed.point(5.3, 0, 1.42));
  rail(glazed.point(-5.3, 0, 0.05), glazed.point(-5.3, 0, 1.42));
  glazed.put("potted", -4.95, 0, 0.5, 0, 1.4);
  glazed.put("olive", 1.2, -0.5, 1.0, 0, 0.95);
  glazed.put("bush", -1.0, 0, 1.0, 0, 0.9);
  glazed.put("bush", 0.2, 0, 1.0, 2, 0.8);

  // ---------------------------------------------------------------- the terrace that looks out over it all
  const lookout = home({ walls: "lime", x: 140, y: 13.6, z: -23.9, wide: 9.8, deep: 6, floors: [[["parlor", 0.5]]], roof: "bare" });
  // It stands on the older homes below, which have windows of their own.
  const end = lookout.point(4.87, 0, -3);
  flank(corner(140.03, 13.6, -23.9, VALLEY), 9.7, -0.3, 1 - 13.6, (u) => hillAt(lookout.point(u, 0, 0).x) - 13.6);
  flank(corner(end.x, end.y, end.z, VALLEY + Math.PI / 2), 5.9, -0.3, 1 - 13.6, (u) => hillAt(end.x - u) - 13.6, 0.3);
  // A garden between it and the house with the tall windows.
  bed(140.2, 149.2, -33.5, -28.8, LANE - 0.4);
  const PATH = 143.2;
  grow(140.8, 148.6, -33, -29.4, LANE - 0.4, 16, 0.9, KINDS, PATH);
  mine("olive", 146.5, LANE - 0.5, -31, 2, 1);
  layFoot(tools, hillAt(140) + 0.08, LANE - 0.4, PATH);

  // ---------------------------------------------------------------- the house with the loggias, over its garden
  bed(149.9, 159, -46, -41.4, 14.9, 5);
  grow(150.6, 158.2, -42.6, -42, 14.9, 9, 0.85);
  grow(150.6, 157, -45.4, -43, 14.9, 9, 0.55);
  mine("olive", 151.4, 14.8, -43, 1, 0.8);
  mine("olive", 157.2, 14.8, -44, 3, 0.95);
  for (const x of [150.8, 152.6]) mine("spill", x, 15.26, -41.42, 0, 0.9);
  bed(153.8, 161.4, -54.3, -46, 14.8, 5);
  grow(154.4, 156.6, -54, -46.4, 14.8, 12, 0.75);
  for (const z of [-52.8, -50.6, -47.6]) mine("spill", 153.8, 15.16, z, VALLEY, 1);
  home({ x: 159.2, y: 15.4, z: -50, turn: 0.45, wide: 8, high: 3.3, floors: [[["loggia-0", 0.9]], [["loggia-1", 0.9]]], roof: "garden", shutters: true });
  mine("citrus", 155.2, 14.7, -53.4, 0, 1.25);

  // ---------------------------------------------------------------- the blue door, the greenhouse and the vine
  const blue = home({ x: 146.6, y: LOW, z: -41.52, wide: 7, deep: 4.6, turn: -VALLEY, floors: [[["door-blue", -2.3]]], high: 2.5, roof: "bare" });
  blue.put("wall-lamp", -1.35, 1.8, 0);
  blue.light(-1.35, 1.75, 0.5, 6, AMBER, 0.9);
  blue.put("potted", -1.35, 0, 0.32, 0, 1.2);
  blue.put("bush", -0.6, 2.5, -0.5, 1, 0.8);
  blue.put("spill", 1.2, 2.52, 0.06, 0, 1);
  blue.put("olive", -2.5, 2.45, -3.2, 1, 0.75);
  blue.put("bush", 0.8, 2.5, -1.2, 1, 0.9);
  blue.put("bush", 2.4, 2.5, -1.4, 3, 1);
  blue.put("lavender", -1.6, 2.5, -0.5, 0, 1);
  const GLASS = 14.1;
  block(145.4, 151.6, -53.4, -46.1, GLASS);
  mine("greenhouse", 148.5, GLASS, -49.9, 0.08);
  for (const x of [-1, 1]) light(148.5 + x, GLASS + 1.4, -49.9, 6, AMBER, 1.6);
  rail(at(145.45, GLASS, -53.3), at(145.45, GLASS, -46.2));
  for (const [x, z, s] of [[146, -47, 1.1], [147.1, -46.9, 0.8], [150.9, -47.4, 1.2], [151, -49.2, 1], [145.9, -51.6, 1]]) mine("potted", x, GLASS, z, x * 3, s);
  const VINE = 10.1;
  const vine = home({ walls: "harbor_timber", x: 139.5, y: VINE, z: -49.6, wide: 5.4, deep: 6, floors: [[["bedroom", 0.8]]], roof: "rail" });
  plant(vine, -2.6, 2.6, 3.25, 0.08, true, 0.6);
  const vineSide = home({ x: 141.7, y: VINE + 0.02, z: -46.88, wide: 4.3, deep: 4, turn: -VALLEY, floors: [[["bedroom", -0.7]]], roof: "bare" });
  vineSide.put("spill", 1.2, 3.25, 0.1, 0, 0.9);
  rail(at(139.6, VINE + 3.2, -46.9), at(143.7, VINE + 3.2, -46.9));
  mine("pergola", 141.9, VINE + 3.2, -49.4, 0.04);
  for (const [x, z] of [[140, -47.3], [143.2, -47.3], [140, -51.8]]) mine("potted", x, VINE + 3.2, z, x + z, 1.1);
  bed(139.5, 143.7, -46.9, -41.3, VINE - 0.3);
  mine("citrus", 142.1, VINE - 0.3, -44.1, 0, 1.2);
  grow(140, 143.3, -46.4, -41.9, VINE - 0.3, 14, 0.8, ["lavender", "bush"]);
  rail(at(139.6, VINE + 0.05, -46.8), at(139.6, VINE + 0.05, -41.4), 0.75);

  // ---------------------------------------------------------------- above the landing
  home({ walls: "terracotta", x: 161.5, y: 20.6, z: -41, wide: 9, floors: [[["kitchen", -2], ["tall", 2.2]]], roof: "garden" });
  home({ walls: "limestone", x: 166.5, y: 23.8, z: -31, wide: 10, floors: [[["tall", -3], ["kitchen", 1.6]]], roof: "rail" });
  home({ x: 167, y: 24.6, z: -51, wide: 9, floors: [[["kitchen", 1]]], roof: "garden" });
  mine("citrus", 164, 22, -50.4, 0, 1.1);
  home({ walls: "lime", x: 172.5, y: 27, z: -41, wide: 8.5, floors: [[["tall", 1.6], ["bedroom", -2]]], roof: "garden" });
  home({ walls: "cast_damp", x: 178, y: 30.4, z: -31, wide: 9, floors: [[["kitchen", -1]]], roof: "wall" });
  for (const [x, z, s] of [[166, -46, 1.3], [171.5, -47.2, 1.5], [177, -36.5, 1.5]]) mine("olive", x, hillAt(x) - 0.1, z, z, s);

  // ---------------------------------------------------------------- the old goods cable from the railway, for swinging in and back up
  const [low, high] = [at(69, 47, -117), at(163.5, 38, -48)];
  build("concrete", boxAt(low.x, low.y + 0.6, low.z, 1.5, low.y - GROUND + 1, 1.5));
  build("steel", boxAt(high.x, high.y + 0.4, high.z, 0.24, 16.4, 0.24));
  for (const end of [low, high]) trim("homes_iron", boxAt(end.x, end.y + 0.2, end.z, 1, 0.5, 1));
  // It sags a little.
  const line = Array.from({ length: 13 }, (_, i) => low.clone().lerp(high, i / 12).add(at(0, -0.22 * i * (12 - i) * 0.4, 0)));
  for (let i = 1; i < line.length; i++) trim("steel", barOf(line[i - 1], line[i], 0.08));
  hold(...line.slice(1, -1));

  // ---------------------------------------------------------------- the lane below, and a house under it
  const lane = 137;
  block(lane, 139.5, -57, -33.6, 8.4, -9);
  paved(lane, 139.5, -57, -33.6, 8.4);
  flight(138.25, LANE, -36.1, Math.PI, 12, { wide: 2.4, body: 2 });
  rail(at(lane + 0.05, LANE, -36), at(lane + 0.05, 8.4, -39.2));
  rail(at(lane + 0.05, 8.4, -39.2), at(lane + 0.05, 8.4, -42.9));
  rail(at(lane + 0.05, 8.4, -46.1), at(lane + 0.05, 8.4, -57));
  // A gangway over to the brick house, for whoever hangs washing on its roof.
  const gangway = barOf(at(137.3, 8.32, -44.5), at(133.7, 6.3, -44.5), 3, 0.14);
  build("wood", { ...gangway, surface: "stair" });
  for (const z of [-43, -46]) rail(at(137.1, 8.3, z), at(133.9, 6.45, z), 1, 0.4);

  // ---------------------------------------------------------------- homes further along the hill
  const FRONTS: [number, Hole[]][] = [
    [6.2, [["loggia-0", 0]]], [6.4, [["tall", -1.4], ["bedroom", 1.5]]], [8.6, [["parlor", 0.8]]], [7.2, [["kitchen", 0.6]]], [9.4, [["kitchen", -2.4], ["loggia-1", 1.8]]],
    [8.2, [["bedroom", -2.4], ["kitchen", 1.4]]], [6, [["tall", 0.5]]], [9.8, [["tall", -2.8], ["parlor", 1.7]]], [7, [["bedroom", -1.6], ["bedroom", 1.6]]],
  ];
  const finishes = ["cast", "limestone", "lime", "cast_damp", "terracotta", "harbor_timber", "render"];
  // Follow the bends in the hillside. Neighbours share a wall or leave a cut for a garden.
  const contour = (z: number) => 3.6 * Math.sin(z / 18) + 1.8 * Math.sin(z / 8);
  for (let row = 0; row < 10; row++) {
    const middle = 121 + row * 8.2;
    for (let z = -66 - roll() * 3; z > -166; ) {
      const [wide, holes] = FRONTS[Math.floor(roll() * FRONTS.length)];
      const spot = z - wide / 2;
      const gap = roll() < 0.4 ? 3 + roll() * 6 : roll() * 0.9;
      z -= wide + gap;
      const x = middle + contour(spot) + (roll() - 0.5) * 2.6;
      if (x < 119 || spot - wide / 2 < -171 || x > ridgeAt(spot) - 21) continue;
      const turn = spot + wide / 2 > -70.5 ? 0 : Math.atan((contour(spot + 3) - contour(spot - 3)) / 6) + (roll() - 0.5) * 0.14;
      const y = hillAt(x) + 2.8 + roll() * 2.1;
      const high = 3.1 + roll() * 0.55;
      const floors = [holes];
      const upper = FRONTS[Math.floor(roll() * FRONTS.length)];
      if (roll() < 0.35) floors.push(upper[0] <= wide ? upper[1] : holes);
      const walls = finishes[Math.floor(roll() * finishes.length)];
      const shape = roll();
      const roof = shape < 0.35 ? "garden" : shape < 0.65 ? "bare" : shape < 0.85 ? "rail" : "wall";
      const c = home({ x, y, z: spot, wide, turn, deep: 5.5, floors, high, walls, roof }, false);
      const top = floors.length * high;
      if (shape < 0.18) {
        const tank = c.point(wide * 0.22, top, -2.7);
        put("house-tank", { ...tank, turn: c.turn, scale: 0.45 + roll() * 0.22 });
      } else if (roof === "bare") {
        // The panels rest on two unequal rails.
        for (const [w, h] of [[-0.6, 0.15], [-2.5, 0.72]]) trim("zinc", c.box(0, top + h, w, wide - 1, h, 0.11));
        for (const side of [-1, 1]) {
          const u = side * (wide - 1) / 4;
          build("cells", barOf(c.point(u, top + 0.15, -0.45), c.point(u, top + 0.81, -2.65), (wide - 1.1) / 2, 0.09));
        }
      } else if (roof === "rail") {
        const cloth = roll() < 0.5 ? "awning_gold" : "awning";
        trim(cloth, barOf(c.point(0, high - 0.24, 0), c.point(0, high - 0.69, 1.45), wide - 1, 0.06), c.box(0, high - 0.68, 1.45, wide - 1, 0.19, 0.05));
        for (const u of [0.6 - wide / 2, wide / 2 - 0.6]) trim("frame", barOf(c.point(u, high - 1.2, 0), c.point(u, high - 0.73, 1.42), 0.05));
      }
      if (spot + wide / 2 > -70.5 && x > 140) {
        const side = corner(x + 2.75, y, spot + wide / 2 + 0.05, 0);
        flank(side, 5.4, top, -3, (u) => hillAt(x + 2.75 + u) - y);
      }
      const front = 2 + roll() * 0.75;
      const half = wide / 2 - 0.3;
      const depth = y - Math.min(...[-half, half].map(u => hillAt(c.point(u, 0, front).x))) + 0.5;
      build("drystone", c.box(0, -0.2, front / 2, half * 2, depth, front));
      build("cast", c.box(0, -0.12, front / 2, half * 2 + 0.12, 0.18, front + 0.1));
      build("cast", c.box(0, 0.48, front - 0.12, half * 2, 0.6, 0.24));
      plant(c, -half, half, -0.08, front - 0.18, false);
      if (gap > 5 && z > -169) {
        const tree = c.point(-half - gap * 0.7, 0, -1.4);
        const [turn, scale] = [roll() * 6, 0.8 + roll() * 0.55];
        put("hill-oak-0", { x: tree.x, y: rooted("hill-oak-0", tree.x, tree.z, scale), z: tree.z, turn, scale });
        const u = -half - 0.8;
        build("drystone", c.box(u, -0.15, front - 0.7, 1.6, depth, 1.4));
        // Each tread descends 17 cm while the ground rises beneath it.
        const start = c.point(u, -0.12, front - 1.4);
        const steps = Math.round((start.y - hillAt(start.x)) / (0.17 + 0.26 * SLOPE * Math.cos(turn)));
        const stair = flight(start.x, start.y, start.z, c.turn + Math.PI, steps, { wide: 1.6, body: depth });
        rail(stair.point(0.75, 0, -1.35), stair.point(0.75, 0, 0), 1, 0.4);
        rail(stair.point(0.75, 0, 0), stair.point(0.75, -steps * 0.17, steps * 0.26), 1, 0.4);
      }
    }
  }

  // ---------------------------------------------------------------- woods between them and over the ridge
  const oak = (x: number, z: number, size: number) => {
    const name = x * 10 % 2 < 1 ? "hill-oak-0" : "hill-oak-1";
    const spot = { x, y: rooted(name, x, z, size), z, turn: roll() * 6, scale: size };
    const crowded = solid.some(({ center, half, turn }) => {
      const from = new Vector3(x - center.x, 0, z - center.z).applyQuaternion(turn.clone().invert());
      return center.y + half.y > spot.y + 2 && Math.abs(from.x) < half.x + size * 3 && Math.abs(from.z) < half.z + size * 3;
    });
    if (!crowded) put(name, spot);
  };
  for (let i = 0; i < 46; i++) {
    const z = -19 - roll() * 152;
    const x = ridgeAt(z) - 5 - roll() * 17;
    if (z < GULLY.from - 3 || z > GULLY.to + 3) oak(x, z, 0.5 + roll() * 0.35);
  }
  // Along the ridge they stand one by one, with sky between the crowns.
  for (let z = -20; z > -171; z -= 6.5 + roll() * 5) {
    if (z < GULLY.from - 1.5 || z > GULLY.to + 1.5) oak(ridgeAt(z) - roll() * 3, z, 0.85 + roll() * 0.45);
  }
  // Undergrowth covers the ground between them.
  for (let i = 0; i < 170; i++) {
    const z = -20 - roll() * 150;
    const x = ridgeAt(z) - 22 + roll() * 18;
    if (z < GULLY.from - 1 || z > GULLY.to + 1) put("bush", { x, y: hillAt(x) - 0.3, z, turn: roll() * 6, scale: 1.3 + roll() * 1.4 });
  }
  // The plain trees of the other hills cover the slope behind it, lower down so that they do not fill the gaps.
  for (let i = 0; i < 120; i++) {
    const z = -20 - roll() * 150;
    const down = 17 + roll() * 20;
    const [x, turn, scale] = [ridgeAt(z) + down, roll() * 6, 1.1 + roll() * 0.7];
    put("far-tree", { x, y: rooted("far-tree", x, z, scale), z, turn, scale });
  }
  // South of the gully the ridge climbs fast. Trees stand on every step of its back.
  for (let i = 0; i < 70; i++) {
    const z = -20 - roll() * 34;
    const back = 9 + roll() * 16;
    const [x, turn, scale] = [ridgeAt(z) + back, roll() * 6, 0.9 + roll() * 0.8];
    put("far-tree", { x, y: rooted("far-tree", x, z, scale), z, turn, scale });
  }
  // Shrubs hang where one step of the ridge meets the next.
  for (let i = 0; i < 90; i++) {
    const z = -20 - 2.5 * Math.floor(roll() * 12);
    const [high, low] = [ridgeAt(z + 1.25), ridgeAt(z - 1.25)];
    const x = low + roll() * 26;
    const [y0, y1] = [hillAt(2 * low - x), hillAt(Math.min(x, 2 * high - x))];
    put("bush", { x, y: y0 + (y1 - y0) * roll() - 0.8, z: z - 0.1, turn: roll() * 6, scale: 1.8 + roll() * 1.4 });
  }
  // Low scrub hides the edge of the ridge.
  for (let z = -48; z > -171; z -= 1.3 + roll()) if (z < GULLY.from - 0.5 || z > GULLY.to + 0.5) put("bush", { x: ridgeAt(z) - roll() * 1.5, y: hillAt(ridgeAt(z)) - 0.9, z, turn: roll() * 6, scale: 0.9 + roll() * 0.6 });
  // Scrub on the open slopes on both sides of the gully.
  for (let i = 0; i < 110; i++) {
    const [x, z] = i % 3 ? [168 + roll() * 20, -57 + roll() * 17] : [168 + roll() * 28, -66 - roll() * 10];
    put("bush", { x, y: hillAt(x) - 0.3, z, turn: roll() * 6, scale: 1.4 + roll() * 1.6 });
  }
  // Woods behind the lookout, with a way through.
  for (let i = 0; i < 70; i++) {
    const [z, back] = [-50 - roll() * 24, 5 + roll() * 16];
    const wayOut = z > GULLY.from + 1 && z < GULLY.to - 1;
    if (wayOut) continue;
    const [name, x, turn, scale] = [i % 4 ? "bush" : "far-tree", ridgeAt(z) + back, roll() * 6, 1.2 + roll()];
    put(name, { x, y: name === "bush" ? hillAt(ridgeAt(z) - back) - 1 : rooted(name, x, z, scale), z, turn, scale });
  }
  for (let i = 0; i < 22; i++) {
    const [x, z] = [125 + roll() * 58, -62 - roll() * 106];
    if (z < GULLY.from - 6) oak(x, z, 0.4 + roll() * 0.3);
  }

  // ---------------------------------------------------------------- the gully: terraces with a channel of water down the middle, a stair beside it, and a court with a pool at its foot
  {
    const [COURT, FOOT, RUN] = [1.2, 154.5, 3.3];
    const topOf = (i: number) => hillAt(FOOT + RUN * i) - GULLY.deep + SLOPE * RUN + 0.1;
    block(139.4, 149, -57.5, -53.4, COURT, -8);
    block(139.4, FOOT, GULLY.from, GULLY.to, COURT, -8);
    build("cast", boxAt(144.2, COURT + 0.9, GULLY.from - 0.1, 9.6, 3, 0.4));
    for (const z of [GULLY.from - 0.1, GULLY.to + 0.1]) build("cast", boxAt((149 + FOOT) / 2, hillAt(FOOT) + 0.45, z, FOOT - 149, 6, 0.4));
    paved(139.6, 149, -60, -55.2, COURT);
    paved(149, FOOT, GULLY.from + 0.2, GULLY.to - 0.1, COURT);
    paved(139.6, 141, GULLY.from + 0.2, -60, COURT);
    // The pool, with a rim to sit on.
    for (const [x0, x1, z0, z1] of [[141, 147.4, -60.5, -60.1], [141, 147.4, -63.5, -63.1], [141, 141.4, -63.1, -60.5], [147, 147.4, -63.1, -60.5]]) build("cast", boxAt((x0 + x1) / 2, COURT + 0.45, (z0 + z1) / 2, x1 - x0, 0.5, z1 - z0));
    trim("pond", boxAt(144.2, COURT + 0.3, -61.8, 5.6, 0.1, 2.6));
    grow(141.2, 147, -64.7, -63.8, COURT, 7, 0.9);
    mine("olive", 148.1, COURT, -64, 1, 1.15);
    mine("citrus", 148, COURT, -57.4, 2, 1.1);
    mine("olive", 140.6, COURT, -57.6, 3, 1);
    for (const [x, z] of [[140.2, -60.4], [147.9, -59.7], [140.2, -64.4]]) mine("potted", x, COURT, z, x, 1.3);
    // From the lane down to the court.
    flight(139.5, 8.4, -54.3, -VALLEY, 42, { wide: 1.6, rise: 7.2 / 42, tread: 0.2, body: 3 });
    rail(at(139.6, 8.4, -55.05), at(147.8, COURT, -55.05), 1, 0.3);
    bed(139.5, 145.4, -53.5, -52.3, 8.2, -4);
    grow(140, 145, -53.2, -52.6, 8.2, 6, 0.9);

    const LAST = 12;
    const climb = (x: number, top: number) => {
      for (let k = 0; k < 15; k++) {
        const up = (SLOPE * RUN * (k + 1)) / 15;
        trim("steps", boxAt(x + (k + 0.5) * (RUN / 15) - RUN, top - SLOPE * RUN + up, -62.1, RUN / 15 + 0.03, up + 0.2, 1.5));
      }
    };
    for (let i = 0; i < LAST; i++) {
      const [x0, top] = [FOOT + RUN * i, topOf(i)];
      const near = i < 10;
      block(x0, x0 + RUN + 0.1, GULLY.from, GULLY.to, top, top - 6);
      trim("soil", boxAt(x0 + RUN / 2 + 0.02, top + 0.03, (GULLY.from + GULLY.to) / 2, RUN - 0.04, 0.06, GULLY.to - GULLY.from));
      build("cast", boxAt(x0 + 0.1, top + 0.3, -58.6, 0.24, 0.5, 2.2), boxAt(x0 + 0.1, top + 0.3, -64, 0.24, 0.5, 2));
      // Low walls hold back the hill on both sides, one step for every terrace.
      for (const [z, s] of [[GULLY.to + 0.1, -1], [GULLY.from - 0.1, 1]]) {
        const high = hillAt(x0 + RUN) + 0.45;
        build("cast", boxAt(x0 + RUN / 2, high, z, RUN + 0.02, high - top + 1.5, 0.4));
        trim("cast", boxAt(x0 + RUN / 2, high + 0.01, z, RUN + 0.06, 0.12, 0.44));
        const face = corner(x0 + RUN / 2, 0, z + s * 0.21, s > 0 ? 0 : Math.PI);
        if (near) weather(face, 0, high, 0.01, RUN, high - top, 0, 1.3);
        for (const u of [-0.9, 0.7]) if (roll() < (near ? 0.75 : 0.35)) face.put("spill", u + roll() * 0.4, high - 0.01, 0.03, 0, 0.9 + roll() * 0.5);
      }
      // The water steps down from trough to trough.
      build("cast", boxAt(x0 + RUN / 2, top + 0.34, -59.75, RUN, 0.4, 0.16), boxAt(x0 + RUN / 2, top + 0.34, -61.05, RUN, 0.4, 0.16));
      trim("pond", boxAt(x0 + RUN / 2, top + 0.2, -60.4, RUN, 0.1, 1.14));
      trim("cast", boxAt(x0 - 0.12, top + 0.16, -60.4, 0.4, 0.14, 0.9));
      trim("fall", boxAt(x0 - 0.3, top + 0.2, -60.4, 0.05, (i ? SLOPE * RUN : top - COURT) - 0.02, 0.72));
      // Each terrace grows something of its own.
      const kinds = [["bush", "bush", "lavender"], ["bush", "bush-pink"], ["bush", "bush-white", "bush"], ["lavender", "lavender", "bush"]][i % 4];
      grow(x0 + 0.5, x0 + RUN - 0.4, -59.3, -57.9, top, near ? 4 : 1, 0.85, kinds);
      grow(x0 + 0.5, x0 + RUN - 0.4, -64.6, -63.3, top, near ? 4 : 1, 1.05, kinds);
      if (i % 3 === 1) mine(i % 2 ? "olive" : "citrus", x0 + 1.6, top - 0.1, -64, i, 1.15);
      if (near) {
        const riser = corner(x0 - 0.02, top - SLOPE * RUN, -58.6, VALLEY);
        weather(riser, 0, SLOPE * RUN + 0.2, 0.012, 2, 2.4);
        if (i % 2) stepLamp(corner(x0 - 0.02, top - SLOPE * RUN, -63.4, VALLEY), 0, 1.5, 0, 0.9);
        else mine("spill", x0 - 0.04, top + 0.3, -58.4 - roll() * 0.6, VALLEY, 1);
      }
      // The stair climbs from terrace to terrace, all the way to the woods.
      climb(x0, top);
    }
    const [low, high] = [at(FOOT - RUN, COURT, -62.1), at(FOOT + RUN * LAST, GULLY.top, -62.1)];
    // Thick enough that nobody can slip in under it.
    const under = at(SLOPE, -1, 0).setLength(1.46);
    solid.push({ ...barOf(low.add(under), high.add(under), 1.5, 3), surface: "stair" });

    // At the top, a lookout where the water springs from a basin.
    {
      const x0 = FOOT + RUN * LAST;
      const top = GULLY.top;
      const x1 = BEHIND;
      block(x0, x1, GULLY.from, GULLY.to, top, top - 8);
      paved(x0, x1, GULLY.from + 0.1, GULLY.to - 0.1, top);
      climb(x0, top);
      for (const [z, high] of [[GULLY.from - 0.1, 40.1], [GULLY.to + 0.1, 36.5]]) {
        build("cast", boxAt((x0 + x1) / 2, high, z, x1 - x0, high - top + 2, 0.4));
        trim("cast", boxAt((x0 + x1) / 2, high + 0.01, z, x1 - x0 + 0.04, 0.12, 0.44));
      }
      build("cast", boxAt(x0 + 1.2, top + 0.45, -60.4, 2.4, 0.5, 1.7));
      trim("pond", boxAt(x0 + 1.15, top + 0.46, -60.4, 2.1, 0.03, 1.2));
      trim("fall", boxAt(x0 - 0.05, top + 0.42, -60.4, 0.05, SLOPE * RUN + 0.2, 0.72));
      mine("olive", x0 + 3.1, top, -58.5, 2, 1.3);
      mine("potted", x0 + 0.7, top, -64.3, 0, 1.4);
      const wall = corner(x0 + 2, top, GULLY.from + 0.11, 0);
      weather(wall, 0, 4.6, 0.012, 4, 4.4);
      stepLamp(wall, 0, 1.3, 0, 0.5);
    }

    // The walls on the sides.
    flank(corner(148.5, 0, -53.42, Math.PI), 6, 14, 2, () => COURT, 0.5);
    flank(corner(157.6, 0, -54.32, Math.PI), 7, 14.8, 6, (u) => hillAt(157.6 - u), 0.9);
    flank(corner(171, 24.6, -55.55, Math.PI), 5.6, 3.2, -5, (u) => hillAt(171 - u) - 24.6);
    const loggias = corner(159.2, 15.4, -50, VALLEY + 0.45);
    const beside = loggias.point(-4.06, 0, -3.5);
    flank(corner(beside.x, 15.4, beside.z, VALLEY + 0.45 - Math.PI / 2), 6.4, 6.6, -1, (u) => hillAt(beside.x - u) - 15.4);
    // Shrubs fill what is left of the slope up to the houses.
    for (let i = 0; i < 130; i++) {
      const [x, z] = [149.5 + roll() * 42, i % 3 ? -54.6 - roll() * 2.6 : -65.5 - roll() * 1.6];
      put("bush", { x, y: hillAt(x) - 0.15, z, turn: roll() * 6, scale: 1 + roll() * 0.9 });
    }
  }

  // ---------------------------------------------------------------- brick houses at the foot
  buildHouses(tools, [[127.6, -50, 13, 13, 9], [127, -74, 12, 14, 9], [121.5, -91, 12, 14, 7], [119, -30, 13, 16, 8]].map(([x, z, wide, deep, storeys]) => boxAt(x, GROUND + 0.8 + 3.2 * storeys, z, wide, 60, deep)));

  // A wall holds the hill back from the street on both sides of the public stair. Shrubs grow in the bed on top and hang over its edge.
  for (const [z0, z1] of [[-56.4, -38.1], [-83.8, -66.2]]) {
    bed(119.2, 121.4, z0, z1, GROUND + 2.6, GROUND - 1);
    grow(119.6, 120.9, z0 + 0.4, z1 - 0.4, GROUND + 2.6, Math.round((z1 - z0) * 1.3));
    const face = corner(119.2, GROUND, (z0 + z1) / 2, VALLEY);
    for (let u = 0.8 - (z1 - z0) / 2; u < (z1 - z0) / 2 - 0.6; u += 1.5 + roll() * 1.6) face.put("spill", u, 2.97, 0.05, 0, 0.7 + roll() * 0.6);
  }
  // Scrub covers the hill where it shows between the houses.
  for (const [z0, z1, count] of [[-43, -38.6, 30], [-83.6, -81.4, 14]]) for (let i = 0; i < count; i++) {
    const x = 122 + roll() * 22;
    put("bush", { x, y: hillAt(x) - 0.3, z: z0 + roll() * (z1 - z0), turn: roll() * 6, scale: 0.8 + roll() * 0.9 });
  }

  // ---------------------------------------------------------------- the public stair, down to the street
  const CUT = -57.2;
  let y = 8.4;
  for (let i = 0; y > GROUND + 1.2; i++) {
    const x = lane + 1.2 - i * 2.35;
    const steps = Math.min(19, Math.round((y - GROUND) / 0.17));
    const [from, way] = i % 2 ? [CUT - 6.6, 0] : [CUT - 1.6, Math.PI];
    const run = steps * 0.27;
    block(x - 1.15, x + 1.15, i % 2 ? CUT - 8.4 : CUT - 1.6, i % 2 ? CUT - 6.6 : CUT, y);
    paved(x - 1.15, x + 1.15, i % 2 ? CUT - 8.4 : CUT - 1.6, i % 2 ? CUT - 6.6 : CUT, y);
    flight(x, y, from, way, steps, { wide: 2, tread: 0.263, body: 3 });
    // The next flight starts at the end of this one, one step out from the hill.
    rail(at(x - 1.1, y, from), at(x - 1.1, y - steps * 0.17, from + (i % 2 ? 1 : -1) * run));
    y -= steps * 0.17;
    if (y > GROUND + 1) {
      const [z0, z1] = i % 2 ? [CUT - 1.6, CUT] : [CUT - 8.4, CUT - 6.6];
      block(x - 1.15, x + 1.15, z0, z1, y);
      paved(x - 1.15, x + 1.15, z0, z1, y);
      if (i % 2 === 0) stepLamp(corner(x + 0.4, y, CUT - 8.35, 0), 0, 0.5, 0, 0.7);
    }
  }
}

/** The solid parts of the models that Pim can stand on or run into. */
const shapes: Record<string, Shape[]> = {
  "hillside-homes-greenhouse": [part("glass", 0, 0.9, 0, 4.4, 1.8, 3), part("glass", 0, 2.1, 0, 4.4, 0.7, 1.4)],
  "hillside-homes-pergola": [part("wood", 0, 2.45, 0, 4.4, 0.16, 3.2), part("wood", 0.2, 0.38, 0, 1.5, 0.76, 0.8)],
  "hillside-homes-post-near": [part("homes_iron", 0, 1.13, 0, 0.08, 2.26, 0.08)],
  "hillside-homes-post-far": [part("homes_iron", 0, 1.45, 0, 0.08, 2.9, 0.08)],
  "hillside-homes-tomatoes": [part("cast", 0, 0.23, 0, 0.5, 0.46, 0.5)],
  "hillside-homes-citrus": [part("wood", 0, 0.8, 0, 0.18, 1.6, 0.18)],
  "hillside-homes-olive": [part("wood", 0, 0.8, 0, 0.18, 1.6, 0.18)],
};

export const hillsideHomes: Place = {
  surfaces,
  name: NAME,
  // Out to the edge of the land, so that no other hill stands behind the ridge.
  area: [111, 400, -172, -18],
  ground: (x, z) => hillAt(Math.min(x, 2 * ridgeAt(z) - x)),
  weather: "sunset",
  views: {
    wide: { stand: [140.4, 16.8, -28.6], yaw: -0.39, pitch: -0.12, weather: "sunset" },
    eye: { stand: [153.55, 17.4, -35.75], yaw: -0.32, pitch: -0.14, weather: "sunset" },
  },
  shapes,
  shadowless: ["spill", "bush", "bush-pink", "bush-white", "lavender", "climber", "wisteria"].map((name) => `${NAME}-${name}`),
  layOut,
};
