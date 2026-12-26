import { Quaternion, Vector3 } from "three";
import type { Place } from ".";
import { GROUND } from "../level";
import { AMBER, CITRUS, GRATE, MOSS, RUNOFF, RUST, boxAt, matrixAt, random } from "../place";
import { part } from "../shapes";

const start = new Vector3(-71, 46, 4);
const end = new Vector3(-50, 37, -21);
export const heading = -Math.atan2(21, 25);
export const feeder = (t: number, side = 0) =>
  start.clone().lerp(end, t).add(new Vector3(side * Math.cos(heading), -4 * t * (1 - t), -side * Math.sin(heading)));

const beds = [
  [-74.94, 13.54, 7.9], [-69.4, 7.95, 2.5],
  [-81.4, 12.9, 10], [-86, 12.9, 10], [-91, 15, 8], [-96, 15, 8], [-101, 15, 8],
  [-106, 6, 24], [-87, -12, 13], [-82, -12, 13], [-77, -12, 13],
  [-92, -13, 12], [-97, -13, 12], [-106, -10, 8],
];
const roll = random(49);
export const trees = beds.flatMap(([x, z, length], row) => {
  const count = Math.round(length / 3.3);
  return Array.from({ length: count }, (_, i) => ({
    x: x + .4 * (roll() - .5), y: 40.67, z: z + length * ((i + .5) / count - .5),
    turn: roll() * 6.28, scale: .89 + roll() * .2, kind: (i + row) % 3,
  }));
});

const shed = [
  part("wood", -2.75, 2, 4.5, 6.5, 4, .2), part("wood", 4.75, 2, 4.5, 2.5, 4, .2),
  part("wood", 2, 3.5, 4.5, 3, 1, .2), part("wood", 0, 2, -4.5, 12, 4, .2),
  ...[-1, 1].flatMap(s => [
    part("wood", s * 6, 2, 0, .2, 4, 9),
    part("wood", s * 6, 4.4, 1, .2, .8, 4.4),
    part("zinc", 0, 4.68, 2 + s * (s === 1 ? 1.47 : 3.5), 13, .17,
      Math.hypot(s === 1 ? 2.5 : 6.5, 1.5) + .52, s * Math.atan(1.5 / (s === 1 ? 2.5 : 6.5))),
  ]),
];

export const orchards: Place = {
  name: "orchards",
  area: [-112, -64, -30, 90],
  weather: "afternoon",
  views: {
    eye: { stand: [-71.38, 40, 12.2], yaw: .305, pitch: .04, weather: "afternoon" },
    wide: { stand: [-55, 48, 43], yaw: .275, pitch: -.21, weather: "afternoon" },
  },
  shapes: {
    "orchards-shed": shed,
    "orchards-bin": [part("wood", 0, .4, 0, 1.2, .8, .8)],
    "orchards-fan": [part("steel", 0, 5, 0, 1.25, 10, 1.25)],
    "orchards-frame": [
      part("girder", 0, 4.85, 0, 1.65, .34, .35),
      part("steel", 0, 5.67, 0, 1.45, .73, .64),
    ],
    "orchards-receiver": [part("girder", 0, 2, -.6, .68, 3.5, .7), part("steel", 0, 3.7, -.35, 1.4, .5, 1.06)],
  },
  layOut({ build, trim, solid, put, mark, light, hold }) {
    build("boards", boxAt(-89, 39.83, 1, 42, 2.43, 46));
    trim("concrete", boxAt(-89, 39.99, 1, 42, .16, 46));
    solid.push(boxAt(-89, 40, 1, 42, .17, 46, "terrace"));
    for (const x of [-103, -89, -75]) for (const z of [-15, 1, 17]) {
      build("boards", boxAt(x, 29.66, z, 4, 29.66 - GROUND, 4));
      put("orchards-pier", { x, y: 37.4, z });
      for (let i = 0; i < 9; i++) {
        const width = 4 + 10 * ((i + .5) / 9) ** 3;
        solid.push(boxAt(x, 37.4 - (8 - i) * .86, z, width, .86, width, "boards"));
      }
    }
    // Guard the edge except for the loading gate and the jump towards the line.
    const fence = (x: number, z: number, dx: number, dz: number) => {
      const n = Math.ceil(Math.hypot(dx, dz) / 2);
      for (let i = 0; i <= n; i++) {
        const a = x + dx * i / n, b = z + dz * i / n;
        trim("steel", boxAt(a, 41.08, b, .063, 1.08, .063), boxAt(a, 40.06, b, .21, .06, .21));
        if (i % 4 === 2) {
          const turn = dx ? (z < 0 ? Math.PI : 0) : Math.sign(x + 89) * Math.PI / 2;
          mark(RUNOFF, a + .2 * Math.sin(turn), 38.85, b + .2 * Math.cos(turn), 1.18, 2.3, turn);
          mark(GRATE, a - .26 * Math.sin(turn), 40, b - .26 * Math.cos(turn), .38, .38, 0, true);
        }
      }
      for (const y of [40.5, 41.1]) trim("zinc", boxAt(x + dx / 2, y, z + dz / 2, dx || .065, .065, dz || .065));
      solid.push(boxAt(x + dx / 2, 41.1, z + dz / 2, dx || .08, 1.1, dz || .08, "steel"));
    };
    fence(-109.8, -21.8, 41.6, 0);
    fence(-109.8, 23.8, 41.6, 0);
    fence(-109.8, -21.8, 0, 45.6);
    fence(-68.2, -21.8, 0, 3.8);
    fence(-68.2, -13, 0, 11);
    fence(-68.2, 4, 0, 19.8);

    // Lift house directly above the west shaft.
    build("concrete", boxAt(-103, 43.2, -15, 4, 3.2, 4));
    build("zinc", boxAt(-103, 43.4, -15, 4.4, .2, 4.4));
    for (const y of [GROUND, 40]) {
      trim("steel", boxAt(-103, y + 2.6, -12.95, 2.8, 2.6, .1));
      for (const s of [-1, 1]) trim("corrugated", boxAt(-103 + s * .64, y + 2.45, -12.88, 1.25, 2.45, .08));
      mark(CITRUS, -103, y + 2.87, -13, .45, .45);
    }

    const mast = { x: -94, y: 40, z: 3, turn: .38 };
    put("orchards-fan", mast);
    const fan = matrixAt(mast);
    // The lower rib bows back towards the valley. It gives Pom a high catch from the next terrace.
    const rib = Array.from({ length: 11 }, (_, i) => new Vector3(2.176 * i, 9.87, -3 * (i / 10) ** 2).applyMatrix4(fan));
    hold(...rib);
    for (const s of [-1, 1]) for (let i = 0; i < 22; i++) {
      const r = (i + .5) / 22;
      const high = 18 * Math.sqrt(1 - r * r);
      solid.push(part("steel", s * (i + .5), 10 + high / 2, -1.5 * (1 + r * r), 1, high, .36, -Math.atan(3 * (1 - r * r) / high))(fan));
    }
    build("concrete", boxAt(-94, 40.95, 3, 3.3, .95, 3.3));
    for (let i = 0; i < 4; i++) {
      const a = .38 + (i + .5) * Math.PI / 2;
      const x = -94 + Math.cos(a) * 7, z = 3 - Math.sin(a) * 7;
      build("concrete", boxAt(x, 40.8, z, 1.55, .8, 1.55));
      mark(RUST, x, 40.39, z + .775, .66, .78);
    }
    for (const [x, z, length] of beds) {
      build("concrete", boxAt(x, 40.67, z, 2.4, 1.27, length));
      trim("soil", boxAt(x, 40.7, z, 2.1, .06, length - .3));
      for (const s of [-1, 1]) {
        build("slab", boxAt(x + s * 1.12, 40.8, z, .16, .14, length), boxAt(x, 40.8, z + s * (length / 2 - .08), 2.08, .14, .16));
        for (let i = 1; i < length; i += 3) mark(MOSS, x + s * 1.2, 40.52, z - length / 2 + i, 1.1, .46, s * Math.PI / 2);
      }
      mark(MOSS, x + .55, 40.47, z + length / 2, 1.1, .62);
    }
    for (const [x, z, length] of beds) {
      for (let at = 1.2; at < length - 1; at += 3.7) put("orchards-rim", { x: x + 1.2, y: 40.8, z: z - length / 2 + at, turn: Math.PI / 2 });
    }
    for (const tree of trees) solid.push(part("wood", 0, .75, 0, .24, 1.5, .24)(matrixAt(tree)));

    put("orchards-shed", { x: -79, y: 40, z: .5 });
    for (const [x, z] of [[-75.4, 4.4], [-79, -.3], [-75.4, -1.5]]) light(x, 42.48, z, 6, AMBER, .84);
    build("wood", boxAt(-78, 41, -.5, 5, .16, 1.2));
    for (const x of [-80.2, -75.8]) for (const z of [-1, 0]) build("wood", boxAt(x, 40.86, z, .13, .86, .13));
    for (const [x, y, z, turn] of [
      [-79, 41, -.5, 0], [-77.65, 41, -.5, .04], [-83.8, 40, 2, 1.5], [-76, 40, -2.9, 0],
      [-76, 40, 4.15, -.08], [-71.26, 40, 5.4, -.2], [-69.87, 40, 5.22, -.3], [-48.4, 33, -22.4, .25],
    ]) put("orchards-bin", { x, y, z, turn });

    put("orchards-frame", { x: start.x, y: 40, z: start.z });
    for (const s of [-1, 1]) {
      const foot = new Vector3(start.x + s * 1.6, 40.8, start.z - s * 1.2 + .7);
      const { x, z } = foot;
      const leg = feeder(0, s * .5).setY(45.54).sub(foot);
      solid.push({
        center: foot.clone().addScaledVector(leg, .5), half: new Vector3(.33, leg.length() / 2, .33),
        turn: new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), leg.normalize()), surface: "girder",
      });
      build("concrete", boxAt(x, 40.8, z, 1.2, .8, 1.2));
      mark(RUST, x, 40.44, z + .6, .4, .67);
    }
    put("orchards-receiver", { x: end.x, y: 33, z: end.z, turn: heading });
    build("concrete", boxAt(-49.64, 33.52, -21.44, 1.55, .52, 1.55));
    hold(feeder(0, -.8).setY(44.66), feeder(0, .8).setY(44.66));
  },
};
