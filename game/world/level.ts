// The route as plain data: solid boxes, beams Pom can catch, and the train line. No rendering here.
import { CatmullRomCurve3, Matrix4, Quaternion, Vector3 } from "three";

/** What a box is made of, which decides how it is drawn and how it sounds. */
export type Surface = "terrace" | "wall" | "pitch" | "street" | "stall" | "tower" | "planter" | "stop";
export type Box = { center: Vector3; half: Vector3; turn: Quaternion; surface: Surface | "train" };
export type Beam = { a: Vector3; b: Vector3 };

/** The top of the steam. Solar city above, steam city below. */
export const STEAM = 14;
export const STREET = -22;
const STILL = new Quaternion();

const boxes: Box[] = [];
/** A box given by its top surface: centre x, top y, centre z, then width, height and depth. */
function block(surface: Surface, x: number, top: number, z: number, width: number, height: number, depth: number) {
  boxes.push({ center: new Vector3(x, top - height / 2, z), half: new Vector3(width / 2, height / 2, depth / 2), turn: STILL, surface });
}

// Solar terraces: run, vault, jump, climb, then over the last rail and into the open.
block("terrace", 0, 40, -6, 18, 3, 40);
block("terrace", 11, 40, -8, 5, 3, 26);
block("wall", 0, 41.05, -9, 9, 1.05, 0.5);
block("terrace", -1, 39, -45, 17, 3, 28);
block("terrace", -1, 41, -54, 17, 2, 10);
block("pitch", 0, 38, -84, 26, 3, 36);
block("wall", 0, 39, -101.4, 26, 1, 0.5);
for (const [x, z] of [[-7.4, 4], [-7.4, -16], [7.4, -20], [-8, -38], [6, -38]]) block("planter", x, x < -7.9 || x === 6 ? 39.8 : 40.8, z, 1.8, 0.8, 5);

// The street under the steam, with a tram stop that steps up to the train roofs.
block("street", 6, STREET, -267, 46, 4, 254);
block("stop", 11, -19.9, -296, 5, 2.1, 5);
block("stop", 11, -17.8, -301, 5, 4.2, 5);
block("stop", 11, -15.7, -306, 5, 6.3, 5);
block("stop", 11, -13.6, -311, 5, 8.4, 5);
block("stop", 11, -11.5, -316, 5, 10.5, 5);
block("stop", 11, -9.4, -321, 5, 12.6, 5);
block("stop", 11.5, -7.4, -336, 6, 1, 25);
for (let i = 0; i < 9; i++) for (const x of [-11.5, 1.5]) if ((i * 5 + x) % 3 > 0.4) block("stall", x, STREET + 3.2, -160 - i * 19, 5.6, 3.2, 3.4);

// Towers line the street and close it off.
for (let i = 0; i < 10; i++) {
  const z = -152 - i * 25;
  block("tower", -28 - (i % 3) * 2, -2 + ((i * 7) % 4) * 4, z, 18, 60, 21);
  block("tower", 42 + (i % 2) * 3, ((i * 5) % 4) * 3.4, z, 18, 60, 21);
}

const beam = (z: number, y: number, x0: number, x1: number, skew = 0): Beam => ({ a: new Vector3(x0, y, z - skew), b: new Vector3(x1, y, z + skew) });
export const beams: Beam[] = [
  beam(-46, 58, -16, 16, 2),
  beam(-131, 37, -24, 24, 3),
  beam(-162, 27, -26, 28, -4),
  beam(-190, 17, -20, 34, 3),
  beam(-218, 11, -20, 34, -3),
  beam(-246, 10, -20, 34, 2),
  beam(-274, 9, -20, 34, -4),
  beam(-302, 11, -20, 34, 3),
  beam(-332, 10, -20, 34, -3),
];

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
export const TRACK_LENGTH = track.getLength();
export const TRAIN_SPEED = 25;
export const TRAINS = 5;
export const CARS = 5;
export const CAR_LENGTH = 18;
const CAR_HALF = new Vector3(1.5, 1.85, 9.1);

// The curve is sampled once; looking up a point on it is then cheap enough for every car on every step.
const SAMPLES = 2400;
const points = track.getSpacedPoints(SAMPLES);
export function alongTrack(distance: number, out: Vector3) {
  const s = ((((distance / TRACK_LENGTH) % 1) + 1) % 1) * SAMPLES;
  const i = Math.floor(s);
  return out.copy(points[i]).lerp(points[(i + 1) % SAMPLES], s - i);
}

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

const cars: Box[] = Array.from({ length: TRAINS * CARS }, () => ({ center: new Vector3(), half: CAR_HALF, turn: new Quaternion(), surface: "train" as const }));
const inverse = new Quaternion();
let placedAt = Number.NaN;
/** Everything solid at a moment in time. Cars come last, so their index stays the same from step to step. */
export const solids: Box[] = [...boxes, ...cars];
export const FIRST_CAR = boxes.length;
export function moveTrains(time: number) {
  if (time === placedAt) return;
  placedAt = time;
  cars.forEach((box, i) => {
    placeCar(Math.floor(i / CARS), i % CARS, time, box.center, box.turn);
    box.center.addScaledVector(front.set(0, 1, 0).applyQuaternion(box.turn), CAR_HALF.y);
  });
}
moveTrains(0);

const past = new Vector3();
const pastTurn = new Quaternion();
/** Velocity of a point on a car, including the sweep of its ends through a curve. */
export function carVelocity(index: number, point: Vector3, out: Vector3) {
  const box = solids[index];
  const moment = 1 / 120;
  placeCar(Math.floor((index - FIRST_CAR) / CARS), (index - FIRST_CAR) % CARS, placedAt - moment, past, pastTurn);
  past.addScaledVector(out.set(0, 1, 0).applyQuaternion(pastTurn), CAR_HALF.y);
  out.copy(point).sub(box.center).applyQuaternion(inverse.copy(box.turn).invert()).applyQuaternion(pastTurn).add(past);
  return out.subVectors(point, out).divideScalar(moment);
}

export const START_POSITION = new Vector3(0, 40, 10);
