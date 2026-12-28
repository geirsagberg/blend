// The mills along the railway and the rows of workshops under the orchards.
import { Euler, Matrix4, Vector3 } from "three";
import { around, dressing, props } from "./houses";
import { part } from "./shapes";
import type { Tools } from "./city";
import { GROUND, STREET, route } from "./level";
import { AMBER, COVER, GRATE, boxAt, matrixAt, random } from "./place";

/** Clear of the piers, railway and main. Center, width and depth in metres. */
const plots = [
  [92, -454, 24, 20], [52, -390, 16, 12], [-44, -374, 8, 20], [68, -366, 16, 20], [-80, -334, 8, 12],
  [-76, -290, 24, 12], [-58, -256, 20, 8], [-78, -254, 12, 12], [-102, -242, 12, 12], [-104, -222, 8, 20],
  [100, -214, 16, 12], [-78, -204, 12, 8], [82, -200, 12, 16], [64, -186, 16, 36], [-104, -178, 8, 12],
  [82, -168, 12, 16], [-54, -164, 20, 8], [52, -154, 24, 20], [74, -142, 12, 12], [56, -134, 8, 12],
  [-104, -118, 8, 20], [84, -114, 16, 12], [58, -112, 12, 16], [104, -106, 16, 36], [-104, -94, 8, 20],
  [-28, -90, 8, 12], [60, -86, 16, 12], [44, -82, 8, 12], [30, -76, 12, 24], [82, -76, 20, 8],
  [106, -72, 12, 24], [38, -52, 12, 16], [106, -50, 12, 12], [30, -32, 12, 16], [-34, -8, 12, 8],
  [24, -4, 16, 16], [76, -2, 8, 20], [-56, 2, 8, 12], [104, 6, 8, 20], [-16, 6, 8, 12],
  [-32, 10, 16, 20], [-50, 16, 12, 8], [74, 16, 12, 8], [58, 20, 12, 16], [22, 28, 20, 16],
  [-64, 32, 16, 16], [-92, 36, 32, 24], [-44, 46, 16, 36], [84, 46, 8, 12], [10, 56, 20, 16],
  [-92, 64, 32, 24], [-10, 64, 12, 16], [-64, 66, 16, 20], [-32, 78, 8, 12], [104, 82, 8, 20],
  [2, 84, 36, 16], [76, 86, 8, 20], [-96, 90, 24, 20], [-56, 92, 32, 24], [-28, 100, 16, 16],
  [0, 102, 8, 12], [84, 110, 8, 20], [-102, 116, 12, 24], [-12, 124, 32, 24], [-60, 138, 24, 12],
  [40, 140, 32, 24], [92, 140, 32, 24], [-98, 140, 20, 16], [-80, 142, 8, 12], [66, 144, 12, 24],
  [8, 150, 24, 20], [-24, 152, 32, 24], [34, 160, 20, 8], [86, 160, 20, 8],
];

export const mills = plots.map(([x, z, w, d]) => boxAt(x, GROUND + 10.4, z, w, 12, d));

/** Market street is two metres above the alleys behind its houses. */
export function foundations({ build, trim, light, pool }: Tools) {
  for (const { center, half, turn, surface } of route) {
    if (surface !== "house" || Math.abs(center.y - half.y - STREET) > 0.01) continue;
    // The baths run starts in the loading recess under the east row.
    if (byBaths(center)) {
      build("stone_house", boxAt(39, STREET, center.z, 12, 2.2, half.x * 2),
        boxAt(47.5, STREET, center.z - 3, 5, 2.2, half.x * 2 - 6));
      trim("slab", boxAt(47.5, STREET + 0.14, center.z + half.x - 3, 5, 0.14, 6));
      trim("lamp", boxAt(45.05, GROUND + 1.8, -239.5, 0.14, 0.18, 0.54));
      light(45.55, GROUND + 1.65, -239.5, 11, AMBER, 0.95);
      pool(47.2, GROUND + 1.2, -239.5, 6.5, AMBER, 0.8);
      continue;
    }
    build("stone_house", { ...boxAt(center.x, STREET + 0.02, center.z, 2 * half.x + 0.06, STREET - GROUND + 0.2, 2 * half.z + 0.06), turn });
  }
}

export const byBaths = (center: Vector3) => center.x === 41.5 && center.z === -247.9;

// Cart roads between the mills, and the shorter loading yards off them. Each one runs on until it meets a curb or another road.
export const lanes = [
  [112, -445.5, 10, 49], [91, -437, 32, 8], [90.65, -429, 31.3, 8], [-78.25, -418, 72.5, 10], [-3.5, -418, 77, 10],
  [94.45, -416, 46.9, 10], [52, -407, 18, 8], [66, -401.1, 10, 47.8], [75, -394.1, 8, 33.8], [83, -400, 8, 22],
  [25.43, -398, 19.15, 6], [39, -401.15, 8, 44.3], [-90, -388, 10, 50], [-104.75, -385, 19.5, 8], [-61, -383, 24, 8],
  [-82, -363.77, 6, 17.55], [56, -355, 6, 56], [-42.75, -360, 18.1, 6], [-109, -359.35, 8, 43.3],
  [-59.35, -351, 51.3, 8], [73, -345.35, 8, 19.3], [84, -331.57, 6, 25.15], [61, -324, 16, 6], [-60, -318, 22, 6],
  [-44, -319, 10, 56], [-90, -305.4, 6, 16.8], [55, -296.48, 8, 31.55], [80, -293, 10, 52], [-109, -281.4, 8, 64.8],
  [71, -277, 8, 20], [-40, -265.35, 10, 51.3], [-49, -236.75, 8, 28.5], [-76, -239, 6, 16], [-70, -228.1, 6, 37.8],
  [57, -221, 8, 32], [78, -217, 6, 16], [-42, -202.75, 10, 39.5], [110, -199, 6, 16], [-109, -198, 8, 26],
  [-88, -196.65, 6, 27.3], [93.85, -187, 41.3, 8], [-61, -180.28, 8, 22.55], [83, -180, 20, 6], [-39, -171, 8, 24],
  [-104.75, -167, 19.5, 8], [112, -168, 6, 30], [69, -158, 8, 18], [84, -155, 18, 8], [-61, -147, 8, 24],
  [-116, -145, 6, 16], [111, -139, 8, 28], [30, -134, 18, 6], [72, -131, 22, 8], [-40, -129, 10, 60],
  [42, -128.35, 6, 29.3], [-26.65, -128, 16.7, 6], [-73, -123.6, 8, 38.8], [55, -124, 20, 6], [16, -115.65, 10, 49.3],
  [69, -108.65, 8, 31.3], [-27, -108.47, 8, 22.95], [25, -101, 8, 24], [-53, -83.4, 8, 24.8], [17, -81, 8, 20],
  [-25.23, -79, 27.55, 8], [96, -76.6, 6, 20.8], [-44, -69.1, 10, 59.8], [-100, -70.85, 6, 24.3],
  [49, -63.35, 8, 23.3], [69, -59.25, 8, 39.1], [-57, -56.35, 8, 29.3], [24, -53, 6, 20], [-108, -50, 10, 66],
  [-36, -48, 6, 18], [-26, -48, 6, 18], [-116, -46.65, 6, 27.3], [-85, -44, 16, 6], [11, -38.35, 8, 37.3],
  [19, -31, 8, 24], [89, -25.4, 8, 52.8], [-74, -24.65, 6, 16.7], [48, -25.25, 6, 18.1], [110, -24, 6, 38],
  [-57, -22.25, 8, 34.5], [-17, -19, 24, 8], [-41, -16, 24, 6], [26.88, -16, 17.35, 6], [-82, -4.4, 10, 54.8],
  [-1, -3, 8, 36], [-98, -1, 10, 48], [-67, -4.65, 8, 55.3], [-110, 3, 6, 40], [48, 6, 6, 22], [20.75, 8, 26.1, 6],
  [19.35, 16, 27.3, 6], [114, 19, 6, 16], [-37.9, 24, 33.8, 6], [37, 28, 8, 22], [44, 28, 6, 22],
  [-21.35, 31, 27.3, 8], [1, 36.6, 8, 20.8], [101.75, 39, 25.5, 8], [-64, 44, 22, 6], [98, 46, 18, 6],
  [25, 50, 8, 26], [-63.9, 52, 21.8, 6], [110, 57, 6, 28], [64, 49.1, 6, 39.8], [83, 64, 8, 22], [45, 67.65, 8, 21.3],
  [-42.35, 69, 25.3, 8], [15.2, 69, 20.4, 8], [58.2, 73, 18.4, 8], [90.1, 78, 17.8, 6], [-28.1, 88, 21.8, 6],
  [-79, 90.4, 8, 26.8], [34.65, 93, 19.3, 8], [104.35, 96, 20.3, 6], [15, 99, 20, 8], [-55.4, 109, 36.8, 8],
  [43, 114.6, 8, 24.8], [-69, 122, 8, 18], [-62, 122, 6, 18], [30.35, 122, 17.3, 6], [84.6, 124, 16.8, 6],
  [-38, 131, 18, 8], [14, 136, 18, 6], [-77.75, 154, 73.5, 10], [60, 161, 30, 8], [101, 161.5, 8, 17],
  [109, 161.5, 8, 17], [-54.57, 163, 27.15, 8], [8, 165, 30, 8],
];

/** The roads lie level with the ground. The footways belong to the houses, in `layYards`. */
const PAVING = 0.02;

/** Where the paving has been taken up and laid again, or has settled: the middle, which way it runs, and how long and wide it is. */
export const relaid: { frame: Matrix4; long: number; wide: number; sunk: number }[] = [];

/** Setts on a bed of sand and earth, in rows across the way `long` runs. Whoever laid them back never got them as level as before.
 * `keep` is a hole around a grating, in meters from the middle. The deeper the patch has sunk, the lower its middle lies. */
function relay({ trim }: Pick<Tools, "trim">, frame: Matrix4, long: number, wide: number, sunk: number, roll: () => number, keep?: [z: number, x: number]) {
  relaid.push({ frame, long, wide, sunk });
  // From further away than the stones are drawn, their bed stands in for them.
  if (!keep) trim("setts_bed", part("", 0, -0.02, 0, wide - 0.1, 0.056, long - 0.1)(frame));
  const rows = Math.round(long / 0.17), deep = long / rows;
  for (let row = 0; row < rows; row++) {
    const z = (row + 0.5) * deep - long / 2;
    // The ends of the rows bite into the old paving, one more than the next.
    const [a, b] = [-wide / 2 - (row % 2 ? 0.13 : 0) - roll() * 0.05, wide / 2 + (row % 2 ? 0 : 0.13) + roll() * 0.05];
    for (let x = a; x < b - 0.08; ) {
      const size = Math.min(b - x, 0.2 + roll() * 0.11), at = x + size / 2;
      x += size;
      if (keep && Math.abs(z) < keep[0] + deep / 2 && Math.abs(at) < keep[1] + size / 2) continue;
      if (roll() < 0.012) continue;
      const edge = Math.min(1, Math.max(Math.abs(at) / (wide / 2), Math.abs(z) / (long / 2)));
      const top = 0.014 + roll() * 0.008 + sunk * 0.022 * edge ** 2;
      const lean = new Matrix4().makeRotationFromEuler(new Euler((roll() - 0.5) * 0.09, (roll() - 0.5) * 0.07, (roll() - 0.5) * 0.07)).setPosition(at, top - 0.05, z);
      const kind = roll();
      dressing.push({ ...part(kind < 0.06 ? "house_coping" : kind < 0.78 ? "sett_worn" : "kerb", 0, 0, 0, size - 0.014, 0.1, deep - 0.014)(frame.clone().multiply(lean)), worn: roll() });
    }
  }
}

/** Carts wear two tracks into the setts, and the rims drain through iron gratings. */
export function streets({ build, mark, put, light, pool, lamps, solid, trim, spots }: Tools, goods: (name: string, place: Matrix4) => void) {
  const tall = [...route, ...solid].map(around).filter(({ min, max }) => min.y < GROUND + 1 && max.y > GROUND + 2.5);
  const trees = (spots.get("tree") ?? []).filter(({ elements }) => elements[13] === GROUND);
  for (const { elements: e } of trees) {
    build("orchards_soil", boxAt(e[12], GROUND + 0.17, e[14], 2.4, 0.2, 2.4));
    for (const s of [-1, 1]) {
      dressing.push(boxAt(e[12] + s * 1.2, GROUND + 0.21, e[14], 0.18, 0.24, 2.58, "kerb"),
        boxAt(e[12], GROUND + 0.21, e[14] + s * 1.2, 2.22, 0.24, 0.18, "kerb"));
    }
  }
  const jobs: { name: string; at: Vector3 }[] = [];
  for (const [x, z, w, d] of lanes) {
    const width = Math.min(w, d), length = Math.max(w, d);
    const turn = w > d ? Math.PI / 2 : 0;
    const frame = matrixAt({ x, y: GROUND, z, turn });
    const strip = (surface: string, across: number, top: number, wide: number, long = length) =>
      part(surface, across, top - 0.06, 0, wide, 0.12, long)(frame);
    const grove = trees.some(({ elements: e }) => Math.abs(e[12] - x) < w / 2 + 1 && Math.abs(e[14] - z) < d / 2 + 1);
    const road = length >= 30;
    build(road ? "street" : "setts_dark", strip("", 0, PAVING, width));
    // The rim lies level with the paving, so carts and feet cross it anywhere. Along a road it is also the gutter.
    const rim = road ? "setts_dark" : "kerb";
    const stones = random(x * 419 + z * 83);
    for (const side of [-1, 1]) {
      const edge = side * (width / 2 - 0.2);
      if (road) dressing.push(strip(rim, edge, PAVING + 0.01, 0.4), part(rim, 0, PAVING - 0.05, side * (length / 2 - 0.2), width - 0.8, 0.12, 0.4)(frame));
      // In a yard it is a row of long stones, some of them knocked out of line.
      else for (const [long, turned] of [[length, 0], [width - 0.8, 1]]) for (let from = -long / 2; from < long / 2 - 0.01; ) {
        const left = long / 2 - from, size = left < 1.6 ? left : 0.7 + stones() * 0.8, s = from + size / 2;
        from += size;
        const loose = stones() < 0.15 ? 1 : 0.2, out = (stones() - 0.5) * 0.05 * loose;
        const lie = new Matrix4().makeRotationY((stones() - 0.5) * 0.06 * loose).setPosition(turned ? s : edge + out, PAVING - 0.048 + stones() * 0.006, turned ? side * (length / 2 - 0.2) + out : s);
        dressing.push({ ...part(rim, 0, 0, 0, turned ? size - 0.02 : 0.38, 0.12, turned ? 0.38 : size - 0.02)(frame.clone().multiply(lie)), worn: stones() });
      }
      const drains = Math.ceil(length / 20);
      for (let i = 0; i < drains; i++) {
        const at = new Vector3(edge, PAVING + 0.015, length * ((i + 0.5) / drains - 0.5)).applyMatrix4(frame);
        mark(GRATE, at.x, at.y, at.z, 0.34, 0.68, turn, true);
        // The ground settles around a grating that leaks. The stones were lifted and laid back, and slope towards it.
        if (stones() < 0.28) relay({ trim }, new Matrix4().makeTranslation(side * (width / 2 - 0.62), PAVING, at.clone().applyMatrix4(frame.clone().invert()).z).premultiply(frame), 1.3 + stones() * 0.7, 0.72, 1, stones);
      }
    }
    // A pipe crosses under the road to the houses on the other side. The trench was filled in and has sunk since, and a cover gets to the valve.
    for (let k = 0, most = Math.ceil(length / 34); k < most; k++) if (length > 14 && !grove && stones() < 0.6) {
      const along = ((k + stones()) / most - 0.5) * (length - 8), wide = 0.75 + stones() * 0.35;
      const across = frame.clone().multiply(new Matrix4().makeRotationY(Math.PI / 2 + (stones() - 0.5) * 0.16).setPosition(0, PAVING, along));
      if (!props.some(({ place }) => Math.hypot(place.elements[12] - across.elements[12], place.elements[14] - across.elements[14]) < 1.5)) {
        const end = (width / 2 - 1.1) * (stones() < 0.5 ? -1 : 1);
        relay({ trim }, across, width - 0.86, wide, 0.7, stones);
        const lid = new Vector3(wide / 2 + 0.62, 0.006, end).applyMatrix4(across);
        mark(COVER, lid.x, lid.y, lid.z, 0.72, 0.72, turn, true);
      }
    }
    /** A stone foot keeps cart wheels off the lamp post. */
    const lamp = (side: number, along: number, reach: number, strength: number) => {
      const at = new Vector3(side * (width / 2 - 0.87), 0.14, along).applyMatrix4(frame);
      build("kerb", part("", side * (width / 2 - 0.87), 0.075, along, 0.64, 0.17, 0.64)(frame));
      put("street-lamp", { x: at.x, y: at.y, z: at.z, turn: turn + (side > 0 ? Math.PI : 0) });
      const bulb = new Vector3(side * (width / 2 - 1.77), 4.98, along).applyMatrix4(frame);
      light(bulb.x, bulb.y, bulb.z, reach, AMBER, strength);
    };
    let pumped: number | undefined;
    if (!road && !grove) {
      const leave = (name: string, place: Matrix4) => {
        const { min, max } = around(part("", 0, 1, 0.6, 2.4, 1, 1)(place));
        if (!tall.some((b) => b.min.x < max.x && b.max.x > min.x && b.min.z < max.z && b.max.z > min.z)) goods(name, place);
      };
      const roll = random(x * 977 + z * 31);
      const onSide = (along: number) => frame.clone().multiply(new Matrix4().makeTranslation(width / 2 - 0.35, PAVING, along))
        .multiply(new Matrix4().makeRotationY(-Math.PI / 2));
      if (roll() < 0.35) {
        const along = (roll() - 0.5) * 5;
        leave("yard-pump", onSide(along));
        pumped = along + 3.1;
      }
      else {
        leave(roll() < 0.5 ? "yard-crates" : "yard-barrels", onSide(-length / 4));
        leave(roll() < 0.6 ? "yard-cart" : "yard-spares", onSide(length / 4));
      }
    }
    // Someone is always in the middle of something. Each yard has its own job lying about, close to the other rim.
    if (!road && !grove && length >= 14) {
      const roll = random(x * 131 + z * 17);
      const things = [...route.filter(({ surface }) => surface !== "ground" && surface !== "street"), ...solid].map(around).filter(({ min, max }) => max.y > GROUND + 0.3 && min.y < GROUND + 1);
      // The job that is farthest from another of its kind. A hose only lies by a pump.
      const apart = (job: string) => Math.min(...jobs.filter(({ name }) => name === job).map(({ at }) => Math.hypot(at.x - x, at.z - z)), 1e3);
      const job = pumped && apart("yard-hose") > 40 ? "yard-hose" : ["yard-setts", "yard-ash", "yard-planks"].sort((a, b) => apart(b) - apart(a))[0];
      const hose = job === "yard-hose";
      for (let attempt = 0; attempt < (hose ? 1 : 6); attempt++) {
        const side = attempt % 2 && !pumped ? 1 : -1;
        const place = frame.clone().multiply(new Matrix4().makeTranslation(hose ? width / 2 - 1.9 : side * (width / 2 - 1.5), PAVING, hose ? pumped! : (roll() - 0.5) * (length - 6)))
          .multiply(new Matrix4().makeRotationY((hose ? 1 : -side) * Math.PI / 2 + (roll() - 0.5) * 0.5));
        const { min, max } = around(part("", 0, 0.6, 0, 3.4, 1, 2.6)(place));
        if (things.some((b) => b.min.x < max.x && b.max.x > min.x && b.min.z < max.z && b.max.z > min.z)) continue;
        goods(job, place);
        jobs.push({ name: job, at: new Vector3().setFromMatrixPosition(place) });
        break;
      }
    }
    if (road) for (let along = 6; along < length - 3; along += 24) lamp(along % 48 === 6 ? -1 : 1, along - length / 2, 13, 0.9);
    // Short alleys and yards with no lamp nearby get one at the edge so no passage goes blind.
    else if (length >= 18 && !lamps.some(({ at }) => at.y < STREET + 5 && Math.hypot(at.x - x, at.z - z) < 26)) lamp(-1, 0, 14, 0.95);
  }
  // Steps at the north end of the raised street, with lamps at foot and head.
  const ramp = part("stair", -2.5, STREET - 1, -78, 5, 0.4, Math.hypot(4, 2), Math.atan(0.5))(new Matrix4());
  ramp.center.add(new Vector3(0, -0.2, 0).applyQuaternion(ramp.turn));
  solid.push(ramp);
  for (const [y, z] of [[STREET, -80.75], [GROUND, -75.25]]) trim("kerb", boxAt(-2.5, y + 0.012, z, 5, 0.1, 1.5));
  for (let i = 0; i < 10; i++) {
    const top = STREET - i * 0.2, z = -79.8 + i * 0.4;
    trim("slab", boxAt(-2.5, top, z, 5, 2.1 - i * 0.2, 0.4));
    trim("nosing", boxAt(-2.5, top + 0.005, z + 0.2, 5, 0.045, 0.07));
    for (const x of [-5.2, 0.2]) build("stone_house", boxAt(x, top + 0.35, z, 0.4, 2.45 - i * 0.2, 0.4));
  }
  // Recessed lamps throw light across the treads under the viaduct.
  for (const [x, y, z] of [[-5, STREET - .35, -78.6], [0, STREET - 1.15, -77]]) {
    trim("lamp", boxAt(x, y, z, .05, .12, .28));
    light(x + Math.sign(-2.5 - x) * .25, y, z, 3.2, AMBER, .42);
    pool(-2.5, y + .5, z, 3.6, AMBER, .45);
  }
  for (const [lx, ly, lz, dir] of [[-5.6, GROUND, -75.4, 0], [0.6, STREET, -80.4, Math.PI]] as const) {
    put("street-lamp", { x: lx, y: ly, z: lz, turn: dir });
    light(lx + (dir ? -0.9 : 0.9), ly + 4.84, lz, 14, AMBER, 1.0);
    pool(lx + (dir ? -1.4 : 1.4), ly + 1.4, lz, 6.5, AMBER, 0.7);
  }
}

/** Loaded carts stand in the same spot outside a loading door until the paving gives way under them. The doors have to be in place. */
export function cartStands({ trim, solid }: Tools) {
  const things = [...route, ...solid].map(around).filter(({ min, max }) => min.y < GROUND + 1 && max.y > GROUND + 0.6 && min.y > GROUND - 1);
  for (const { name, place } of props.filter(({ name, place }) => /^entry-(shutter|works)/.test(name) && Math.abs(place.elements[13] - GROUND) < 0.3)) {
    const stones = random(Math.round(place.elements[12] * 71 + place.elements[14] * 5) + name.length);
    const middle = place.clone().multiply(new Matrix4().makeTranslation((stones() - 0.5) * 0.4, 0, 3.25));
    const [x, z] = [middle.elements[12], middle.elements[14]];
    if (stones() < 0.5) continue;
    // The bed must lie on one level, and nothing may stand on it.
    const under = lanes.map(([lx, lz, w, d]) => Math.min(w / 2 - 0.4 - Math.abs(x - lx), d / 2 - 0.4 - Math.abs(z - lz))).reduce((a, b) => Math.max(a, b));
    if (Math.abs(under) < 1.3 || things.some(({ min, max }) => x > min.x - 1.2 && x < max.x + 1.2 && z > min.z - 1.2 && z < max.z + 1.2)) continue;
    middle.elements[13] = GROUND + (under > 0 ? PAVING : 0);
    relay({ trim }, middle.multiply(new Matrix4().makeRotationY(Math.PI / 2)), 2 + stones() * 0.8, 1.7 + stones() * 0.4, 1, stones);
  }
}
