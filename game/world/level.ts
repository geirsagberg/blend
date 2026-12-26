// The route as plain data: solid boxes, beams Pom can catch, and the train line. No rendering here.
import { CatmullRomCurve3, Matrix4, Quaternion, Vector3 } from "three";

/** What a box is made of, which decides how it is drawn and how it sounds. */
export type Surface = "terrace" | "wall" | "pitch" | "street" | "stall" | "tower" | "planter" | "stop" | "stair" | "fence" | "bridge";
export type Box = { center: Vector3; half: Vector3; turn: Quaternion; surface: string };
/** `bridge` marks those that people walk over. The others carry a steam main. */
export type Beam = { a: Vector3; b: Vector3; bridge: boolean };

/** The top of the steam. Solar city above, steam city below. */
export const STEAM = 14;
export const STREET = -22;
/** The lower city lies on this, and the estuary laps at its quay. */
export const GROUND = STREET - 2;
export const WATER = GROUND - 3;
export const QUAY = -470;
const STILL = new Quaternion();

/** Everything on the route that Pim runs on, over or along. */
export const route: Box[] = [];
/** The stalls and towers of the ordinary street. `city.ts` adds them to the route, unless a place is built there. */
export const oldStreet: Box[] = [];
/** A box given by its top surface: centre x, top y, centre z, then width, height and depth. */
function block(surface: Surface, x: number, top: number, z: number, width: number, height: number, depth: number, list = route) {
  list.push({ center: new Vector3(x, top - height / 2, z), half: new Vector3(width / 2, height / 2, depth / 2), turn: STILL, surface });
}

// Solar terraces: run, vault, jump, climb, then over the last rail and into the open.
block("terrace", 0, 40, 4, 18, 3, 60);
block("terrace", 11, 40, -8, 5, 3, 26);
block("wall", 0, 41.05, -9, 9, 1.05, 0.5);
block("terrace", -1, 39, -45, 17, 3, 28);
block("terrace", -1, 41, -54, 17, 2, 10);
block("pitch", 0, 38, -84, 26, 3, 36);
block("wall", 0, 39, -101.4, 26, 1, 0.5);
// The net keeps the ball in, and leaves the middle open for the leap.
for (const s of [-1, 1]) {
  block("fence", s * 12.85, 42, -84, 0.12, 4, 35.4);
  block("fence", s * 9.6, 42, -101.4, 6.6, 4, 0.12);
}
for (const [x, z] of [[-7.4, 4], [-7.4, -16], [7.4, -20], [-8, -38], [6, -38]]) block("planter", x, x < -7.9 || x === 6 ? 39.8 : 40.8, z, 1.8, 0.8, 5);

// The street under the steam, with a station whose roof is level with the train roofs.
block("street", 6.5, STREET, -267, 57, 4, 254);
block("stop", 11.5, -7.4, -336, 6, 14.6, 25);
// The platform is level with the train floors, and starts at a landing in front of the station.
block("stop", 15.9, -10, -336, 2.8, 1, 25);
block("stop", 14.1, -10, -321.5, 6.4, 1, 4);
/** The stair from the street to the platform. `head` and `foot` say where along the street it ends. */
export const STAIR = { x: 13, wide: 4, top: -10, head: -319.5, foot: -296 };
{
  const { x, wide, top, head, foot } = STAIR;
  const turn = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -Math.atan((top - STREET) / (head - foot)));
  const half = new Vector3(wide / 2, 0.5, Math.hypot(head - foot, top - STREET) / 2);
  route.push({ center: new Vector3(x, (top + STREET) / 2, (head + foot) / 2).add(new Vector3(0, -half.y, 0).applyQuaternion(turn)), half, turn, surface: "stair" });
}
// Market stalls stand close along both sides of a lane, back to back with a row that faces the swing, and here and there
// against the houses behind the track.
for (let i = 0; i < 26; i++) for (const x of [-11.5, 1.5]) if ((i * 5 + (x > 0 ? 2 : 0)) % 7 > 1) block("stall", x, STREET + 3.2, -158 - i * 6.6, 3.6, 3.2, 5.6, oldStreet);
for (let i = 0; i < 18; i++) if (i % 5 !== 3) block("stall", 5.4, STREET + 3.2, -164 - i * 6.6, 3.6, 3.2, 5.6, oldStreet);
for (let i = 0; i < 9; i++) block("stall", 29, STREET + 3.2, -168 - i * 21, 3.6, 3.2, 5.6, oldStreet);

/** Which of the houses on the left has a yard in front. */
const YARD = 3;
// Towers line the street and close it off.
for (let i = 0; i < 10; i++) {
  const z = -152 - i * 25;
  // Two pairs are tall enough for a footbridge between them.
  const tall = i === 4 || i === 6;
  // One house stands back from the street, behind a yard.
  block("tower", i === YARD ? -37 : -28 - (i % 3) * 2, tall ? 20 : -2 + ((i * 7) % 4) * 4, z, 18, 60, 21, oldStreet);
  block("tower", 42 + (i % 2) * 3, tall ? 17 : ((i * 5) % 4) * 3.4, z, 18, 60, 21, oldStreet);
}

const beam = (z: number, y: number, x0: number, x1: number, skew = 0, bridge = false): Beam => ({ a: new Vector3(x0, y, z - skew), b: new Vector3(x1, y, z + skew), bridge });
export const beams: Beam[] = [
  beam(-46, 58, -16, 16, 2),
  beam(-131, 37, -24, 24, 3),
  // Low enough to fly over after the first swing.
  beam(-190, 13, -20, 34, 3),
  // The bridges meet the houses at a floor and a door.
  beam(-247.5, 11.15, -20, 34, 1.5, true),
  beam(-285, 11, -20, 34, -8),
  beam(-302, 11.15, -20, 34, 3, true),
  beam(-332, 10, -20, 34, -3),
];
for (const { a, b, bridge } of beams) {
  if (!bridge) continue;
  const turn = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.atan2(a.z - b.z, b.x - a.x));
  const center = a.clone().lerp(b, 0.5).add(new Vector3(0, 1.94, 0));
  route.push({ center, half: new Vector3(a.distanceTo(b) / 2 + 2, 0.11, 1.3), turn, surface: "bridge" });
}

/** The line runs down the steam street, climbs out through the surface and passes the first terrace. */
export const track = new CatmullRomCurve3(
  [
    [19, -11, -165], [19, -11, -210], [19, -11, -260], [19, -11, -310], [19, -11, -362], [33, -9.5, -402], [60, -4, -412], [82, 4, -380], [88, 13, -310],
    [84, 23, -230], [77, 31, -170], [62, 35.6, -110], [36, 36.3, -62], [18.5, 36.5, -28], [16.6, 36.5, 0], [15, 36, 34], [2, 33, 72],
    [-30, 26, 86], [-55, 17, 58], [-62, 8, 8], [-58, -1, -48], [-42, -8, -100], [-8, -11, -136],
  ].map(([x, y, z]) => new Vector3(x, y, z)),
  true,
  "centripetal",
);
track.arcLengthDivisions = 1200;
/** A curve is sampled once. Looking up a point at a distance along it is then cheap enough for every car on every step. */
function measured(curve: CatmullRomCurve3, samples: number) {
  const points = curve.getSpacedPoints(samples);
  const length = curve.getLength();
  return {
    length,
    at(distance: number, out: Vector3) {
      const s = Math.max(0, Math.min(1, distance / length)) * samples;
      const i = Math.min(samples - 1, Math.floor(s));
      return out.copy(points[i]).lerp(points[i + 1], s - i);
    },
  };
}
const rails = measured(track, 2400);
export const TRACK_LENGTH = rails.length;
export const alongTrack = (distance: number, out: Vector3) => rails.at(((distance % TRACK_LENGTH) + TRACK_LENGTH) % TRACK_LENGTH, out);

/** The orchard line brings fruit from the gardens to the quay: over the valley, along the roofs and down past the last house.
 * These are the heads of its pylons. */
export const PYLONS = [[-38, 42, -24], [-23, 47.5, -64], [-20, 50, -112], [-23.5, 38, -177], [-23.5, 31, -252], [-21.5, 29, -302], [-25.5, 22, -352], [-13, 13, -425]].map(([x, y, z]) => new Vector3(x, y, z));
/** How far to each side of the pylons its two cables hang. */
export const LINE_GAUGE = 1.75;
/** The way to the right along the line at one of its pylons. */
export function besideLine(i: number) {
  const along = PYLONS[Math.min(PYLONS.length - 1, i + 1)].clone().sub(PYLONS[Math.max(0, i - 1)]);
  return new Vector3(-along.z, 0, along.x).normalize();
}
/** Between the pylons a cable sags. */
const cable = (side: number) => {
  const heads = PYLONS.map((head, i) => head.clone().addScaledVector(besideLine(i), side * LINE_GAUGE));
  return measured(new CatmullRomCurve3(heads.flatMap((head, i) => (i ? [heads[i - 1].clone().lerp(head, 0.5).add(new Vector3(0, -0.03 * head.distanceTo(heads[i - 1]), 0)), head] : [head]))), 400);
};
const ride = cable(1);
/** How far along a curve it comes closest to a point. */
const closest = ({ length, at }: typeof ride, point: Vector3) => {
  const spot = new Vector3();
  const steps = Array.from({ length: Math.ceil(length) }, (_, i) => i);
  return steps.reduce((best, d) => (at(d, spot).distanceToSquared(point) < at(best, spot).distanceToSquared(point) ? d : best));
};
/** One cable is for Pom to run along, and the crates travel on the other. `pylons` is how far along the ride they stand. */
export const orchardLine = { ride, crates: cable(-1), pylons: PYLONS.map((head) => closest(ride, head)) };
export const TRAIN_SPEED = 25;
export const TRAINS = 5;
export const CARS = 5;
export const CAR_LENGTH = 18;
export const CAR_HALF = new Vector3(1.5, 1.85, 9.1);

const front = new Vector3();
const back = new Vector3();
const basis = new Matrix4();
/** Places one car at a moment in time. Its origin is on the rail and it faces -z. */
export function placeCar(train: number, car: number, time: number, position: Vector3, turn: Quaternion) {
  const middle = START + time * TRAIN_SPEED + (train * TRACK_LENGTH) / TRAINS - car * (CAR_LENGTH + 0.2);
  alongTrack(middle + 6, front);
  alongTrack(middle - 6, back);
  position.copy(front).add(back).multiplyScalar(0.5);
  turn.setFromRotationMatrix(basis.lookAt(back, front, new Vector3(0, 1, 0)));
}
/** Chosen so that a train draws level with a runner who takes the route without stopping. */
const START = 150;

export const START_POSITION = new Vector3(0, 40, 10);
