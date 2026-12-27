// The mills along the railway and the rows of workshops under the orchards.
import { Matrix4, Vector3 } from "three";
import { dressing } from "./houses";
import { part } from "./shapes";
import type { Tools } from "./city";
import { GROUND, STREET, route } from "./level";
import { AMBER, GRATE, boxAt, matrixAt, random } from "./place";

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

// Cart roads between the mills, and the shorter loading yards off them.
const lanes = [
  [112, -450, 10, 34], [91, -437, 32, 8], [90, -429, 30, 8], [-78, -418, 72, 10],
  [-4, -418, 68, 10], [94, -416, 46, 10], [52, -407, 18, 8], [66, -402, 10, 46], [75, -402, 8, 18],
  [83, -400, 8, 22], [26, -398, 18, 6], [39, -395, 8, 32], [-90, -388, 10, 50],
  [-104, -385, 18, 8], [-61, -383, 24, 8], [-82, -363, 6, 16], [56, -362, 6, 42], [-43, -360, 16, 6],
  [-109, -353, 8, 28], [-60, -351, 50, 8], [73, -346, 8, 18], [84, -331, 6, 24], [61, -324, 16, 6],
  [-60, -318, 22, 6], [-44, -317, 10, 52], [-90, -305, 6, 16], [55, -294, 8, 18], [80, -293, 10, 52],
  [-109, -281, 8, 64], [71, -277, 8, 20], [-40, -266, 10, 50], [-49, -240, 8, 22], [-76, -239, 6, 16],
  [-70, -233, 6, 28], [57, -221, 8, 32], [78, -217, 6, 16], [-42, -202, 10, 38], [110, -199, 6, 16],
  [-109, -198, 8, 26], [-88, -196, 6, 26], [97, -187, 32, 8], [-61, -180, 8, 22], [83, -180, 20, 6],
  [-39, -171, 8, 24], [-104, -167, 18, 8], [112, -164, 6, 22], [69, -158, 8, 18], [84, -155, 18, 8],
  [-61, -147, 8, 24], [-116, -145, 6, 16], [111, -139, 8, 28], [30, -134, 18, 6], [72, -131, 22, 8],
  [-40, -129, 10, 60], [42, -129, 6, 28], [-27, -128, 16, 6], [-73, -127, 8, 32], [55, -124, 20, 6],
  [16, -115, 10, 48], [69, -108, 8, 30], [-27, -108, 8, 22], [25, -101, 8, 24], [-53, -81, 8, 20],
  [17, -81, 8, 20], [-27, -79, 24, 8], [96, -77, 6, 20], [-44, -73, 10, 48],
  [-100, -73, 6, 20], [49, -64, 8, 22], [69, -56, 8, 30], [-57, -56, 8, 26], [24, -55, 6, 16],
  [-108, -50, 10, 66], [-36, -48, 6, 18], [-26, -48, 6, 18], [-116, -44, 6, 22], [-85, -44, 16, 6],
  [11, -41, 8, 32], [19, -31, 8, 24], [89, -25, 8, 52], [-74, -25, 6, 16], [48, -25, 6, 16],
  [110, -24, 6, 38], [-57, -22, 8, 34], [-20, -19, 18, 8], [-44, -16, 18, 6], [27, -16, 16, 6],
  [-82, -4, 10, 54], [-1, -3, 8, 36], [-98, -1, 10, 48], [-67, 2, 8, 42], [-110, 3, 6, 40],
  [48, 4, 6, 18], [21, 8, 24, 6], [25, 16, 16, 6], [114, 19, 6, 16], [-33, 24, 24, 6],
  [37, 28, 8, 22], [44, 28, 6, 22], [-22, 31, 26, 8], [1, 37, 8, 20], [101, 39, 24, 8],
  [-64, 44, 22, 6], [98, 46, 18, 6], [25, 50, 8, 26], [-63, 52, 20, 6], [110, 57, 6, 28],
  [64, 59, 6, 20], [83, 64, 8, 22], [45, 67, 8, 20], [-46, 69, 18, 8], [15, 69, 20, 8],
  [58, 73, 18, 8], [91, 78, 16, 6], [-31, 88, 16, 6], [-79, 90, 8, 26], [34, 93, 18, 8],
  [104, 96, 18, 6], [15, 99, 20, 8], [-55, 109, 36, 8], [43, 115, 8, 24], [-69, 122, 8, 18],
  [-62, 122, 6, 18], [31, 122, 16, 6], [85, 124, 16, 6], [-38, 131, 18, 8], [14, 136, 18, 6],
  [-77, 154, 72, 10], [60, 161, 30, 8], [101, 160, 8, 14], [109, 160, 8, 14], [-52, 163, 22, 8],
  [8, 165, 30, 8],
];

/** Carts wear two tracks into the setts. The lower course beside the footway drains through iron gratings. */
export function streets({ build, mark, put, light, pool, lamps, solid, trim, spots }: Tools, goods: (name: string, place: Matrix4) => void) {
  const trees = (spots.get("tree") ?? []).filter(({ elements }) => elements[13] === GROUND);
  for (const { elements: e } of trees) {
    build("orchards_soil", boxAt(e[12], GROUND + 0.17, e[14], 2.4, 0.2, 2.4));
    for (const s of [-1, 1]) {
      dressing.push(boxAt(e[12] + s * 1.2, GROUND + 0.21, e[14], 0.18, 0.24, 2.58, "kerb"),
        boxAt(e[12], GROUND + 0.21, e[14] + s * 1.2, 2.22, 0.24, 0.18, "kerb"));
    }
  }
  for (const [x, z, w, d] of lanes) {
    const width = Math.min(w, d), length = Math.max(w, d);
    const turn = w > d ? Math.PI / 2 : 0;
    const frame = matrixAt({ x, y: GROUND, z, turn });
    const strip = (surface: string, across: number, top: number, wide: number, long = length) =>
      part(surface, across, top - 0.06, 0, wide, 0.12, long)(frame);
    const grove = trees.some(({ elements: e }) => Math.abs(e[12] - x) < w / 2 + 1 && Math.abs(e[14] - z) < d / 2 + 1);
    const road = length >= 30;
    build(road ? "street" : "setts_dark", strip("", 0, 0.045, width));
    const edge = width / 2 - 1.25;
    for (const side of [-1, 1]) {
      if (road && !grove) dressing.push(strip("setts_dark", side * 0.78, 0.057, 0.16, length - 1));
      if (!road && side === 1) continue;
      build("pavement", strip("", side * (edge + 0.67), 0.14, 1.2, length - 1.2));
      dressing.push(strip("kerb", side * edge, 0.15, 0.18, length - 1.2),
        strip("setts_dark", side * (edge - 0.28), 0.055, 0.35, length - 1.2));
      const drains = Math.ceil(length / 20);
      for (let i = 0; i < drains; i++) {
        const at = new Vector3(side * (edge - 0.28), 0.065, length * ((i + 0.5) / drains - 0.5)).applyMatrix4(frame);
        mark(GRATE, at.x, at.y, at.z, 0.34, 0.68, turn, true);
      }
    }
    if (!road && !grove) {
      const roll = random(x * 977 + z * 31);
      const onSide = (along: number) => frame.clone().multiply(new Matrix4().makeTranslation(width / 2 - 0.35, 0.045, along))
        .multiply(new Matrix4().makeRotationY(-Math.PI / 2));
      if (roll() < 0.35) goods("yard-pump", onSide((roll() - 0.5) * 5));
      else {
        goods(roll() < 0.5 ? "yard-crates" : "yard-barrels", onSide(-length / 4));
        goods(roll() < 0.6 ? "yard-cart" : "yard-spares", onSide(length / 4));
      }
    }
    if (road) {
      for (let along = 6; along < length - 3; along += 24) {
        const side = along % 48 === 6 ? -1 : 1;
        const at = new Vector3(side * (edge + 0.38), 0.14, along - length / 2).applyMatrix4(frame);
        put("street-lamp", { x: at.x, y: at.y, z: at.z, turn: turn + (side > 0 ? Math.PI : 0) });
        const bulb = new Vector3(side * (edge - 0.52), 4.98, along - length / 2).applyMatrix4(frame);
        light(bulb.x, bulb.y, bulb.z, 13, AMBER, 0.9);
      }
    } else if (length >= 18 && !lamps.some(({ at }) => at.y < STREET + 5 && Math.hypot(at.x - x, at.z - z) < 26)) {
      // Short alleys and yards with no lamp nearby get a street lamp at the footway edge so no passage goes blind.
      const at = new Vector3(-(edge + 0.38), 0.14, 0).applyMatrix4(frame);
      put("street-lamp", { x: at.x, y: at.y, z: at.z, turn });
      const bulb = new Vector3(-(edge - 0.52), 4.98, 0).applyMatrix4(frame);
      light(bulb.x, bulb.y, bulb.z, 14, AMBER, 0.95);
    }
  }
  // Steps at the north end of the raised street, with lamps at foot and head.
  const ramp = part("stair", -2.5, STREET - 1, -78, 5, 0.4, Math.hypot(4, 2), Math.atan(0.5))(new Matrix4());
  ramp.center.add(new Vector3(0, -0.2, 0).applyQuaternion(ramp.turn));
  solid.push(ramp);
  for (const [y, z] of [[STREET, -80.75], [GROUND, -75.25]]) trim("slab", boxAt(-2.5, y + 0.012, z, 5, 0.1, 1.5));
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
