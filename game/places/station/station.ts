// The station: a vaulted hall half inside the hill, where the trains stop on their way from the sea to the upper city. Beyond it two bastions carry gardens under sails of amber glass.
import { MathUtils, Matrix4, Vector3 } from "three";
import { CAR_HALF, CAR_LENGTH, branchBays, fromBranch } from "../../world/level";
import { AMBER, PALE, boxAt, matrixAt, random } from "../../world/place";
import { type Shape, leaning, part, railing, solid } from "../../world/shapes";
import { reach } from "../../world/turnout";
import type { Place } from "../place";
import { surfaces } from "./surfaces";

const { clamp } = MathUtils;
/** The models share one frame: x points out over the valley, n the way the trains run, and y = 0 is the top of the rails. The hall opens at n = 0. */
const ORIGIN = { x: 159.3, y: 8, z: -390.4, turn: (160 * Math.PI) / 180 };
const [SIN, COS] = [Math.sin(ORIGIN.turn), Math.cos(ORIGIN.turn)];
/** From that frame to the city. */
export const at = (x: number, y: number, n: number) => new Vector3(ORIGIN.x + x * COS - n * SIN, ORIGIN.y + y, ORIGIN.z - x * SIN - n * COS);
const within = (x: number, z: number) => {
  const [dx, dz] = [x - ORIGIN.x, z - ORIGIN.z];
  return { x: dx * COS - dz * SIN, n: -dx * SIN - dz * COS };
};

const FLOOR = 0.95;
export const BACK = -36;
const LANDING = FLOOR + 3.7;
const DECK = FLOOR + 5;
/** The vault from its left foot to its right one, as x and y. It has to match `arch` in `models/places/station.py`. */
const vault = (grow: number, steps: number) => Array.from({ length: steps + 1 }, (_, i) => [-2 - (10 + grow) * Math.cos((Math.PI * i) / steps), 6.15 + (6.4 + grow) * Math.sin((Math.PI * i) / steps)]);
/** How far a spot is outside a box on the map. */
const outside = (x: number, n: number, [x0, x1, n0, n1]: number[]) => Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(n0 - n, 0, n - n1));

/** The slope of the hill, cut away where the station stands and piled up against the back of the hall. */
function ground(x: number, z: number) {
  const { x: right, n } = within(x, z);
  const slope = -25.5 + (x - 116) * 0.8;
  const cut = outside(right, n, [-16, 13, BACK - 1.5, 27]);
  if (!cut) return Math.min(slope, ORIGIN.y - 2.2);
  // Uphill the bank rises behind a wall, and never higher than the roof of the hall.
  return Math.min(slope, ORIGIN.y + (right < -16 ? clamp(9.6 - Math.max(0, n) * 0.09, 6, 10) : -2.2) + cut * 0.9);
}

/** The ground the two bastions stand on. */
const BASTIONS = [[-26, -9, 41, 58], [14.5, 28, 36, 51]];

/** The four bands of glass between the hoops in station.py's fan. Each pane rises towards the rim. */
const rings = [0.9, 3.6, 6.4, 8.8, 11];
const bowl = (r: number) => 9.15 + 3.25 * (0.25 + 0.75 * r / 11) * r / 11;
const panes = Array.from({ length: 24 }, (_, i) => {
  const turn = new Matrix4().makeRotationY((i + 0.5) * Math.PI / 12);
  return rings.slice(1).map((outer, k): Shape => {
    const inner = rings[k];
    const rise = bowl(outer) - bowl(inner);
    const run = outer - inner;
    const pane = part("glass", 0, (bowl(inner) + bowl(outer)) / 2 - 0.04, (inner + outer) / 2, 2 * outer * Math.tan(Math.PI / 24), 0.18, Math.hypot(run, rise), -Math.atan2(rise, run));
    return (place) => pane(place.clone().multiply(turn));
  });
}).flat();

const shapes: Record<string, Shape[]> = {
  "station-hall": [
    solid("wood", -12, -10.88, FLOOR, FLOOR + 2.63, -6.24, -1.28),
    solid("wood", -10.9, -10.49, FLOOR + .98, FLOOR + 1.08, -4.69, -1.44),
    ...[-7.2, -28.8].map((n) => solid("station_iron", -8.07, -3.93, 4.025, 5.975, n - .13, n + .13)),
    solid("station_brick", -13, -12, -1, 7, BACK - 3.6, 0),
    solid("station_brick", 8, 9, -1, 7, BACK - 3.6, 0),
    solid("station_brick", -12, -3.1, -1, 13, BACK - 3.6, BACK),
    solid("station_brick", 3.1, 8, -1, 13, BACK - 3.6, BACK),
    solid("station_brick", -3.1, 3.1, 7.2, 13, BACK - 3.6, BACK),
    ...Array.from({ length: 6 }, (_, i) => BACK + i * 7.2).flatMap((n) => [solid("concrete", -12, -10.9, 0, 6.2, n - 0.7, Math.min(n + 0.7, 0)), solid("concrete", 6.9, 8, 0, 6.2, n - 0.7, Math.min(n + 0.7, 0)), solid("concrete", -12, -10.3, FLOOR, FLOOR + 1.25, n - 0.95, n + (n === BACK ? 1.6 : 0.95))]),
    ...[-26.6, -13, 18.4].map((n) => solid("wood", -10.4, -9.5, FLOOR, FLOOR + 1, n - 0.75, n + 0.75)),
    ...vault(1, 12).slice(1).map(([x1, y1], i): Shape => {
      const [x0, y0] = vault(1, 12)[i];
      return leaning("station_stone", [[x0, y0, BACK - 3.6], [x0, y0, 0.1]], [[x1, y1, BACK - 3.6], [x1, y1, 0.1]]);
    }),
  ],
  "station-floor": [
    solid("station_floor", -12.6, -1.75, -1, FLOOR, BACK, 24),
    solid("station_floor", 6.25, 10.7, -1, FLOOR, 4, 24),
    solid("steel", -2.1, -2, FLOOR, FLOOR + 1.05, 2.4, 24),
    solid("steel", -12, -2, FLOOR, FLOOR + 1.05, 23.85, 23.95),
    solid("steel", 10.4, 10.5, FLOOR, FLOOR + 1.05, 4, 24),
    solid("steel", 6.3, 10.5, FLOOR, FLOOR + 1.05, 23.85, 23.95),
  ],
  "station-track": [
    solid("gravel", -2.2, 6.3, -1.2, -0.22, BACK - 3.9, 26),
    solid("steel", 2.9, 5.5, -0.2, 1.3, 20.1, 20.9),
    solid("station_iron", 6.83, 7.21, FLOOR, FLOOR + 4, 17.81, 18.19),
    solid("station_iron", 6.88, 7.16, FLOOR + 3.76, FLOOR + 4.04, 15.3, 18),
  ],
  "station-far-platform": [
    solid("wood", 10.2, 10.36, FLOOR, FLOOR + 2.4, 7.35, 11.25),
    solid("wood", 9.7, 10.26, FLOOR + 0.4, FLOOR + 0.47, 7.5, 11.1),
    solid("steel", 9.0, 10.42, FLOOR + 2.5, FLOOR + 2.76, 7.2, 11.4),
    solid("steel", 10.13, 10.27, FLOOR, FLOOR + 2.3, 19.9, 21.3),
    solid("steel", 9.98, 10.38, FLOOR, FLOOR + 0.8, 19.15, 19.55),
    solid("wood", 9.58, 10.32, FLOOR, FLOOR + 0.8, 15.36, 16.84),
    ...[[7.75, 5.1, 0.32, 0.42], [8.35, 5.28, 0.25, 0.34], [8.98, 5.62, 0.24, 0.3]].map(([x, n, half, high]) => solid("wood", x - half, x + half, FLOOR, FLOOR + high, n - 0.13, n + 0.13)),
  ],
  "station-base": [
    solid("concrete", 8.2, 11.2, -16, -0.3, 0, 26),
    solid("concrete", -13, 11, -16, -0.9, 0, 26),
    ...Array.from({ length: 5 }, (_, i) => solid("concrete", -13, -12, -5.6, 10.05 - i * 0.7, 1.5 + i * 7.6, 9.1 + i * 7.6)),
    ...Array.from({ length: 5 }, (_, i) => solid("concrete", -12, -11.45, -5.6, 9.6 - i * 0.7, 1.3 + i * 7.6, 2.3 + i * 7.6)),
  ],
  "station-main": [
    ...Array.from({ length: 7 }, (_, i) => solid("station_iron", -11.7, -9.25, FLOOR + 1.9, FLOOR + 2.6, BACK + 1.6 + i * 5.5, BACK + 1.8 + i * 5.5)),
    solid("ceramic", -9.8, -8.9, FLOOR + 2.6, FLOOR + 3.5, BACK, 0.5),
  ],
  "station-kiosk": [
    solid("station_brick", -12, -6.75, 0, FLOOR + 4.22, 0.5, 6),
    solid("steel", -11.7, -6.6, FLOOR + 4.2, FLOOR + 5.15, 0.36, 0.44),
    solid("steel", -11.7, -6.6, FLOOR + 4.2, FLOOR + 5.15, 6.06, 6.14),
    solid("steel", -6.69, -6.61, FLOOR + 4.2, FLOOR + 5.15, 0.4, 6.1),
    solid("steel", -9.5, -8.6, FLOOR + 4.2, FLOOR + 6.4, 2.15, 3.05),
  ],
  "station-footbridge": [
    leaning("grating", [[-6.85, FLOOR, 8], [-5.35, FLOOR, 8]], [[-6.85, LANDING, 12], [-5.35, LANDING, 12]], 0.3),
    solid("grating", -6.85, -4.65, LANDING - 0.15, LANDING, 12, 13.6),
    leaning("grating", [[-4.65, LANDING, 12], [-4.65, LANDING, 13.6]], [[-2.4, DECK, 12], [-2.4, DECK, 13.6]], 0.3),
    solid("grating", -2.4, 8.2, DECK - 0.36, DECK, 12, 13.6),
    leaning("grating", [[6.7, FLOOR, 18.6], [8.2, FLOOR, 18.6]], [[6.7, DECK, 13.6], [8.2, DECK, 13.6]], 0.3),
    solid("steel", -2.4, 8.2, DECK, DECK + 1.05, 11.96, 12.04),
    solid("steel", -2.4, 6.7, DECK, DECK + 1.05, 13.56, 13.64),
    solid("steel", 8.16, 8.24, DECK, DECK + 1.05, 12, 13.6),
    ...[-6.85, -5.35].map((x) => railing("steel", [x, FLOOR, 8], [x, LANDING, 12], 1.05)),
    railing("steel", [-6.85, LANDING, 12], [-6.85, LANDING, 13.6], 1.05),
    railing("steel", [-6.85, LANDING, 13.6], [-4.65, LANDING, 13.6], 1.05),
    ...[12, 13.6].map((n) => railing("steel", [-4.65, LANDING, n], [-2.4, DECK, n], 1.05)),
    ...[6.7, 8.2].map((x) => railing("steel", [x, FLOOR, 18.6], [x, DECK, 13.6], 1.05)),
    ...[-4.9, 2.1, 7.6].flatMap((x) => [12.1, 13.5].map((n) => solid("steel", x - 0.11, x + 0.11, -0.3, DECK - 0.3 - (x < -4 ? 1.3 : 0), n - 0.11, n + 0.11))),
    solid("steel", -6.8, -6.6, FLOOR, LANDING, 13.4, 13.6),
    // The feet of the columns.
    ...[[-4.9, FLOOR], [2.1, -0.3], [7.6, FLOOR]].map(([x, y]) => solid("concrete", x - 0.33, x + 0.33, y, y + 0.4, 11.85, 13.75)),
  ],
  "station-gantry": [
    solid("steel", 1.95, 2.25, 6.95, 7.45, BACK, 3.3),
    solid("steel", 1.95, 2.25, -0.3, 7.9, 3.15, 3.45),
    solid("steel", 9.25, 9.55, FLOOR, 7.5, 3.15, 3.45),
    solid("steel", 2.1, 9.4, 7.2, 7.5, 3.2, 3.4),
    ...[1, 2, 3, 4].map((i) => solid("steel", 2.1, 7.3, 7.2, 7.5, BACK + i * 7.2 - 0.1, BACK + i * 7.2 + 0.1)),
  ],
  "station-gardens": [
    ...[[...BASTIONS[0], -12, 19.4], [...BASTIONS[1], -32, 20.2]].flatMap(([x0, x1, n0, n1, low, top]) => [
      solid("concrete", x0 - 0.35, x1 + 0.35, low, top, n0 - 0.35, n1 + 0.35),
      solid("concrete", x0, x1, top, top + 1, n0, n0 + 0.3),
      solid("concrete", x0, x1, top, top + 1, n1 - 0.3, n1),
    ]),
    solid("concrete", -26, -25.7, 19.4, 20.4, 41, 58),
    solid("concrete", 27.7, 28, 20.2, 21.2, 36, 51),
    solid("concrete", 18, 27, 20.2, 26.1, 42.5, 50.5),
    // The bridge: its deck, its two feet, and the haunches of the arch between them.
    solid("concrete", -9, 14.5, 16.7, 18.95, 43.8, 49.2),
    solid("concrete", -9, -4.1, -30, 18, 44, 49),
    solid("concrete", 12.1, 14.5, -30, 18, 44, 49),
    ...[[-4.1, -2.6, 13.2], [-2.6, -0.8, 15.2], [8.8, 10.6, 15.2], [10.6, 12.1, 13.2]].map(([a, b, low]) => solid("concrete", a, b, low, 17, 44, 49)),
    ...[43.9, 49.1].map((n) => solid("concrete", -9, 14.5, 18.9, 20, n - 0.15, n + 0.15)),
  ],
  // The sail holds Pim along its spokes. Two boxes over each other come close to a circle.
  "station-fan": [solid("steel", -0.8, 0.8, 0, 8.6, -0.8, 0.8), ...panes],
};

/** Where the sails stand: x, y and n in the frame of the station, and their size. No two may meet, so the second stays under the one on the tower. */
const FANS = [[-12.6, 19.4, 47, 0.95], [18, 20.2, 39, 0.7], [22.5, 26, 47, 0.5], [2.4, 18.9, 46.5, 0.55]];
/** How far it is from a spot up to the glass of the lowest sail over it. */
const headroom = (x: number, y: number, n: number) => Math.min(...FANS.map(([east, foot, north, scale]) => {
  const r = Math.hypot(x - east, n - north) / scale;
  return r > 11 ? Infinity : foot + bowl(r) * scale - y;
}));

export const station: Place = {
  surfaces,
  name: "station",
  area: [116, 190, -442, -312],
  ground,
  hilly: true,
  weather: "clear",
  laysRails: (spot) => spot.y > 0 && within(spot.x, spot.z).n < 20,
  views: {
    platform: { stand: at(-5.25, FLOOR, -16).toArray(), yaw: ORIGIN.turn - 0.15, pitch: 0.165, weather: "clear", at: 2.4, fov: 47 },
  },
  shapes,
  layOut({ put, place, solid: solids, hold, light, vents, gather, meet, stroll, tread }) {
    const roll = random(29);
    for (const name of ["hall", "roof", "floor", "track", "base", "main", "kiosk", "footbridge", "gantry", "gardens", "far-platform"]) put(`station-${name}`, ORIGIN);
    const spot = (x: number, y: number, n: number, turn = 0, scale = 1) => {
      const { x: east, y: up, z } = at(x, y, n);
      return { x: east, y: up, z, turn: ORIGIN.turn + turn, scale };
    };
    for (const [x, y, n, scale] of FANS) put("station-fan", spot(x, y, n, x, scale));
    // The same stretches of the line as the city leaves to the station, so that the rails meet on both ends.
    for (const { at: from, next } of branchBays.at(-1)!) if (station.laysRails!(from)) place("rail-track", reach(from, next, 6));
    // A train that is out of service stands on the siding.
    for (let car = 0; car < 3; car++) {
      const here = spot(4.2, 0, 10 - car * (CAR_LENGTH + 0.2), car === 2 ? Math.PI : 0);
      put(car === 1 ? "train-car" : "train-nose", here);
      solids.push({ center: at(4.2, CAR_HALF.y, 10 - car * (CAR_LENGTH + 0.2)), half: CAR_HALF, turn: boxAt(0, 0, 0, 1, 1, 1).turn.clone().setFromRotationMatrix(matrixAt(here)), surface: "train" });
    }

    // The gardens: bushes along the parapets, trees behind them, and some that hang over the edge. Nothing is planted where it would grow through a sail.
    const plant = (name: string, x: number, y: number, n: number, turn: number, scale: number) => {
      if (headroom(x, y, n) > 1.5) put(name, spot(x, y, n, turn, scale));
    };
    for (const [x0, x1, n0, n1, y] of [[-25, -9.6, 41.6, 57.4, 19.4], [15.1, 27.4, 36.6, 50.4, 20.2], [18.4, 26.6, 43, 50, 26], [-8.6, 14, 44.4, 44.6, 19], [-8.6, 14, 48.4, 48.6, 19]]) {
      const edge = n1 - n0 < 1 ? [[x0, n0, x1, n0]] : [[x0, n0, x1, n0], [x1, n0, x1, n1], [x0, n1, x1, n1], [x0, n0, x0, n1]];
      for (const [ax, an, bx, bn] of edge) {
        const long = Math.hypot(bx - ax, bn - an);
        for (let along = 0.6; along < long; along += 1.2 + roll() * roll() * 4) {
          const [x, n] = [ax + ((bx - ax) * along) / long, an + ((bn - an) * along) / long];
          plant(roll() < 0.2 ? "baths-bloom" : "baths-shrub", x, y + 0.5, n, roll() * 6, 0.9 + roll() * 0.7);
          if (roll() < 0.25 && n === n0) plant("baths-trail", x, y + 0.9, n - 0.7, Math.PI, 0.9 + roll() * 0.9);
        }
      }
    }
    for (const [x, y, n, scale] of [[-11, 19.4, 43.4, 0.85], [-19.5, 19.4, 44, 1.1], [-23.5, 19.4, 47.5, 1.2], [-10.6, 19.4, 55.6, 1], [16.6, 20.2, 48.8, 0.9], [25.8, 20.2, 38.4, 1.1], [-3, 19, 47.4, 0.6], [9.5, 19, 47.6, 0.65]]) put("tree", spot(x, y, n, roll() * 6, scale));

    // The hillside around it is overgrown.
    for (let i = 0; i < 420; i++) {
      const [x, z] = [116 + roll() * 74, -442 + roll() * 130];
      const { x: right, n } = within(x, z);
      const room = Math.min(outside(right, n, [-17, 14, BACK - 4, 28]), fromBranch(x, z) - 4, ...BASTIONS.map((bastion) => outside(right, n, bastion)));
      if (room < 2.5 || ground(x, z) < -21) continue;
      const wide = room > 6 && roll() < 0.4;
      put(wide ? `hill-oak-${roll() < 0.5 ? 0 : 1}` : "hill-scrub", { x, y: ground(x, z) - 0.2, z, turn: roll() * 6, scale: 0.7 + roll() * (wide ? 0.4 : 0.7) });
    }

    // Pom can hold on under the girder, the footbridge, the arch of the bridge and the rims of the sails.
    hold(at(2.1, 6.9, BACK + 2), at(2.1, 6.9, 3));
    hold(at(-2, DECK - 0.4, 12.8), at(8, DECK - 0.4, 12.8));
    hold(at(4, 16.5, 44.2), at(4, 16.5, 48.8));
    hold(at(-9.35, FLOOR + 2.55, BACK + 2), at(-9.35, FLOOR + 2.55, 0));
    for (const [x, y, n, scale] of FANS) {
      hold(...Array.from({ length: 48 }, (_, i) => {
        const angle = i * Math.PI / 24;
        return at(x + 11 * scale * Math.cos(angle), y + bowl(11) * scale, n + 11 * scale * Math.sin(angle));
      }));
    }

    for (let i = 0; i < 5; i++) {
      const lamp = at(2.1, 4.5, -3.9 - i * 7.2);
      light(lamp.x, lamp.y, lamp.z, 15, AMBER, 1.5);
    }
    for (const [x, y, n, reach, power] of [[-6.4, 3.3, -0.6, 10, 1], [-5.8, 2.6, 4.1, 7, 0.8], [-7.75, 2.6, -0.8, 4, 0.5], [-3.4, 4.6, 12, 12, 1.3], [5.2, 4.6, 12, 10, 1]]) {
      const lamp = at(x, y, n);
      light(lamp.x, lamp.y, lamp.z, reach, AMBER, power);
    }
    const far = at(-6, 2.4, -30);
    light(far.x, far.y, far.z, 14, PALE, 0.7);
    vents.push({ at: at(-9.05, FLOOR + 6.4, 2.6), size: 3.6, rise: 9 });

    // Ama Rask listens for leaks along the main.
    meet("ama", at(-7.9, FLOOR, -23.6), at(-5, FLOOR, -14));
    put("tunnel-lamp", spot(-7.32, FLOOR - 2.32, -21.6, Math.PI));
    const lamp = at(-9.2, FLOOR + 2.2, -21.5);
    light(lamp.x, lamp.y, lamp.z, 7, AMBER, 1.6);
    // Travelers wait for the next train.
    for (const [x, n] of [[-4.6, 17], [-7.6, 19.5], [-5.2, -28]]) {
      const here = at(x, FLOOR, n);
      gather(here.x, here.y, here.z);
    }
    stroll(at(-3.8, FLOOR, 21), at(-4.2, FLOOR, -33));
    // Across the tracks, feet have worn a line from the stair to the shelter, and from there to the doors of the train.
    for (const line of [[[7.45, 18.8], [8.7, 19.7], [8.9, 16.5], [8.8, 9.4], [8.7, 6.3], [7.3, 4.8]], [[8.8, 15.6], [7.3, 14.4]], [[8.9, 18.9], [9.6, 20.6]]]) {
      for (let i = 1; i < line.length; i++) tread(at(line[i - 1][0], FLOOR, line[i - 1][1]), at(line[i][0], FLOOR, line[i][1]), 0.75);
    }
    for (const n of [-24, -10, 16.4]) put("bench", spot(n > 0 ? -11.2 : -10.2, FLOOR, n, -Math.PI / 2));
    // Goods wait along the back of the platform: spare valves for the upper city, and oranges on their way down.
    put("yard-crates", spot(-10.5, FLOOR, -16.5, Math.PI / 2));
    put("yard-barrels", spot(-10.4, FLOOR, -5.4, Math.PI / 2));
    put("yard-cart", spot(-11.2, FLOOR, 11.6, Math.PI / 2 + 0.1));
    for (const [x, n, turn] of [[-10.1, -29.3, 1.7], [-9.9, -30.8, 1.45], [-10.7, 20.6, 1.5]]) put("orchards-bin", spot(x, FLOOR, n, turn));
  },
};
