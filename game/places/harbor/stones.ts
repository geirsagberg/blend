// Lays the paving, walls and copings of the harbor stone by stone. No two that lie next to each other look alike.
import { Matrix4, Quaternion, Vector3 } from "three";
import type { Tools } from "../../world/city";
import { RUNOFF, random } from "../../world/place";

/** The stones of one kind come from different beds. */
const BEDS: Record<string, string[]> = {
  granite: ["granite", "granite", "granite", "granite_dark", "granite_dark", "granite_dark", "granite_moss"],
  sett: ["sett", "sett_dark", "sett_dark"],
  wet_flag: ["wet_flag", "wet_flag_dark"],
};
type Flat = readonly [x: number, z: number];

export function mason({ place, mark }: Tools, seed: number) {
  const roll = random(seed), seep = random(seed + 1);
  const between = (a: number, b: number) => a + (b - a) * roll();
  /** One stone around a center. Its worn face looks towards `face` and `long` runs along it, in meters along, across and through. */
  const stone = (kind: "sett" | "flag" | "nose", surface: string, center: Vector3, face: Vector3, long: Vector3, size: [number, number, number], lean = 0) => {
    const bed = BEDS[surface] ?? [surface];
    const flip = roll() < 0.5 ? -1 : 1;
    const turned = new Matrix4().makeBasis(long.clone().multiplyScalar(flip), face, long.clone().cross(face).multiplyScalar(flip));
    const tilt = new Quaternion().set(between(-lean, lean), between(-lean, lean), between(-lean, lean), 1).normalize();
    const matrix = new Matrix4().compose(center, tilt, new Vector3(1, 1, 1)).multiply(turned).scale(new Vector3(size[0], size[2], size[1]));
    place(`harbor-${kind}-${1 + Math.floor(roll() * 3)}/${bed[Math.floor(roll() * bed.length)]}`, matrix);
  };
  const UP = new Vector3(0, 1, 0);
  const EAST = new Vector3(1, 0, 0);

  /** Courses across an area, given as x from and to, then z from and to. */
  const paved = (kind: "sett" | "flag", surface: string, [x0, x1, z0, z1]: number[], top: number, long: number, deep: number, keep?: (x: number, z: number) => boolean) => {
    const gap = kind === "sett" ? 0.012 : 0.018;
    for (let z = z1, row = 0; z - 0.15 > z0; row++) {
      let d = Math.min(deep * (kind === "sett" ? between(0.82, 1.18) : between(0.7, 1.35)), z - z0);
      if (z - d - z0 < deep * 0.4) d = z - z0;
      for (let x = x0 - (row % 2) * long * between(0.3, 0.6); x < x1 - 0.05; ) {
        const wide = long * between(0.66, 1.34);
        const [a, b] = [Math.max(x, x0), x1 - x - wide < long * 0.3 ? x1 : x + wide];
        if (b - a > 0.12 && (!keep || keep((a + b) / 2, z - d / 2)))
          stone(kind, surface, new Vector3((a + b) / 2, top - 0.075 + between(-0.008, 0.005), z - d / 2), UP, EAST, [b - a - gap * between(0.6, 1.6), d - gap * between(0.6, 1.6), 0.15], kind === "sett" ? 0.008 : 0.006);
        x = b;
      }
      z -= d;
    }
  };
  /** A wall of dressed stones between two spots on the map, which looks towards `out`. */
  const wall = (surface: string, a: Flat, b: Flat, top: number, foot: number, out: Flat, long = 1, high = 0.5) => {
    const [from, way, face] = [new Vector3(a[0], 0, a[1]), new Vector3(b[0] - a[0], 0, b[1] - a[1]), new Vector3(out[0], 0, out[1])];
    const length = way.length();
    way.normalize();
    const rows = Math.max(1, Math.round((top - foot) / high));
    const course = (top - foot) / rows;
    for (let row = 0; row < rows; row++)
      for (let at = -between(0.2, 0.7) * long * (row % 2); at < length; ) {
        const wide = long * between(0.6, 1.35);
        const [p, q] = [Math.max(0, at), Math.min(length, at + wide)];
        if (q - p > 0.1) stone("flag", surface, from.clone().addScaledVector(way, (p + q) / 2).addScaledVector(face, between(-0.18, -0.135)).setY(top - (row + 0.5) * course), face, way, [q - p - 0.022, course - 0.022, 0.4]);
        // Water finds an open joint in the top course. The wall below it may stand a little proud.
        if (row === 0 && q < length - 0.4 && seep() < 0.19) {
          const joint = from.clone().addScaledVector(way, q).addScaledVector(face, 0.065);
          const down = (top - foot) * (0.18 + 0.78 * seep());
          mark(RUNOFF, joint.x, top - down / 2, joint.z, 0.24 + 0.72 * seep(), down, Math.atan2(face.x, face.z));
        }
        at += wide;
      }
  };
  /** A row of coping stones from one spot on the map to another. `ropes` have sawn grooves into it where they run over the edge. */
  const coping = (surface: string, a: Flat, b: Flat, top: number, deep: number, high: number, every = 0.95, ropes: Flat[] = []) => {
    const way = new Vector3(b[0] - a[0], 0, b[1] - a[1]);
    const length = way.length();
    way.normalize();
    for (let at = 0; at < length - 0.05; ) {
      const wide = length - at < every * 1.4 ? length - at : every * between(0.75, 1.25);
      const middle = new Vector3(a[0], top - high / 2 + between(-0.01, 0.01), a[1]).addScaledVector(way, at + wide / 2);
      if (ropes.some(([x, z]) => Math.hypot(x - middle.x, z - middle.z) < wide / 2 + 0.3)) {
        const [grooves, groove] = [2 + Math.floor(roll() * 2), 0.075];
        const ridge = (wide - 0.02 - grooves * groove) / (grooves + 1);
        for (let i = 0; i <= grooves; i++) {
          const from = 0.01 - wide / 2 + i * (ridge + groove);
          stone("nose", surface, middle.clone().addScaledVector(way, from + ridge / 2), UP, way, [ridge, deep, high]);
          if (i < grooves) stone("nose", surface, middle.clone().addScaledVector(way, from + ridge + groove / 2).setY(middle.y - between(0.035, 0.06)), UP, way, [groove + 0.02, deep - 0.03, high]);
        }
      } else stone("nose", surface, middle, UP, way, [wide - 0.02, deep * between(0.96, 1.03), high], 0.003);
      at += wide;
    }
  };
  /** Tufts of weed along a wall. */
  const weed = (a: Flat, b: Flat, y: number, out: Flat, count: number, size: number) => {
    for (let i = 0; i < count; i++) {
      const t = roll();
      const at = new Vector3(a[0] + (b[0] - a[0]) * t + out[0] * 0.05, y + between(-0.25, 0.25) * size, a[1] + (b[1] - a[1]) * t + out[1] * 0.05);
      place("harbor-tuft", new Matrix4().compose(at, new Quaternion().setFromAxisAngle(UP, Math.atan2(out[0], out[1])), new Vector3(1, 1, 1).multiplyScalar(size * between(0.7, 1.3))));
    }
  };
  return { stone, paved, wall, coping, weed, UP };
}
