// What floats over the city where nothing is overhead: fog combs over the valley, lids that dance on chimney steam, lamps
// along the channel, and the mirror over Market Street. Each is held up softly, so it gives when Pom hangs on, and springs back. No rendering here.
// The sizes have to match `models/floats.py`.
import { Quaternion, Vector3 } from "three";
import type { Tools } from "./city";
import { GROUND, STREET, WATER } from "./level";
import { AMBER, matrixAt } from "./place";
import { type Shape, part } from "./shapes";

export type FloatKind = "lid" | "lamp" | "comb" | "mirror";
/** `at` is the middle of what Pom holds on to, when nothing hangs from it. `foot` is what it is tied to. */
export type Float = { kind: FloatKind; at: Vector3; turn: number; foot: Vector3 };

/** How each kind gives. `sink` and `sway` are how many meters it moves when Pim hangs still from it, and `tip` how far it leans, in
 * radians for each meter out from the middle. `beat` is how fast it springs back, and `calm` how soon it settles, where 1 is at once.
 * `jolt` is how much of the speed of a catch it takes up. */
const GIVE: Record<FloatKind, { sink: number; sway: number; tip: number; beat: number; calm: number; jolt: number; bob: number; rock: number }> = {
  lid: { sink: 0.6, sway: 0.3, tip: 0.06, beat: 5.2, calm: 0.24, jolt: 0.2, bob: 0.1, rock: 0.03 },
  lamp: { sink: 0.7, sway: 0.8, tip: 0.05, beat: 3.4, calm: 0.34, jolt: 0.24, bob: 0.16, rock: 0.02 },
  comb: { sink: 0.55, sway: 0.35, tip: 0.009, beat: 3, calm: 0.4, jolt: 0.16, bob: 0.2, rock: 0.012 },
  mirror: { sink: 0.5, sway: 0.6, tip: 0.04, beat: 3, calm: 0.36, jolt: 0.2, bob: 0.12, rock: 0.008 },
};
/** How far down Pim may hang from each, in meters. It keeps them over the roofs, and over the steam under the combs. */
export const FLOAT_LINE: Record<FloatKind, number> = { lid: 17, lamp: 24, comb: 29, mirror: 20 };
/** The furthest that anything moves or leans, however hard the catch. */
const FURTHEST = { shift: 2, tip: 0.42 };

const lid = (x: number, y: number, z: number, foot: number): Float => ({ kind: "lid", at: new Vector3(x, y, z), turn: x, foot: new Vector3(x, foot, z) });
const lamp = (x: number, y: number, z: number, px: number, pz: number): Float => ({ kind: "lamp", at: new Vector3(x, y, z), turn: Math.atan2(z - pz, px - x), foot: new Vector3(px, WATER + 2.4, pz) });
const comb = (x: number, y: number, z: number, turn: number, foot: [number, number, number]): Float => ({ kind: "comb", at: new Vector3(x, y, z), turn, foot: new Vector3(...foot) });
/** The middle of the glass that sends the sun down the well to Market Street. The beam ends here. */
export const SUN_MIRROR = new Vector3(-16.1, 20, -122.75);
/** The winches that hold the mirror, and which pivot of its yoke each rope runs to: 1 on the right of the glass and -1 on the left.
 * Each pivot has one rope ahead of the glass and one behind it, so the four pull evenly and hold the aim.
 * With them the keepers draw the mirror in over the lane and down to the paving, to clean the glass. */
export const WINCHES = [
  { foot: new Vector3(-18, STREET, -142), pivot: 1 },
  { foot: new Vector3(-31, GROUND, -127), pivot: 1 },
  { foot: new Vector3(15, GROUND, -125), pivot: -1 },
  { foot: new Vector3(-20, GROUND, -102), pivot: -1 },
];
/** The bar hangs this far under the middle of the glass. */
const BAR = 4.2;
/** How far the glass tips down, in radians. */
const TIPPED = (19 * Math.PI) / 180;
/** Halfway between the storm's sun and the foot of the beam. `models/floats.py` tips the glass down to match. */
const mirror: Float = { kind: "mirror", at: SUN_MIRROR.clone().setY(SUN_MIRROR.y - BAR), turn: 2.34, foot: WINCHES[0].foot };
export const floats: Float[] = [
  comb(-62, 53, -48, 0.6, [-69, 40.6, -21]),
  comb(-66, 48, -115, 0.5, [-52, 27.6, -110]),
  comb(-79, 44, -170, 0.35, [-69, 24.6, -184]),
  lid(-61, 18, -270, GROUND),
  lid(-78, 16.5, -322, GROUND),
  lid(-80.5, 13.5, -374, GROUND),
  lid(-79, 10, -420, GROUND),
  // Two more stand aside, for another way through.
  lid(-96, 15.5, -289, GROUND),
  lid(-45, 13.5, -345, GROUND),
  lamp(22, -5, -485, 17, -488),
  lamp(28, 2, -530, 24, -533),
  lamp(39, -4, -574, 43, -571),
  lamp(54, 5, -615, 50, -618),
  lamp(6, -1, -560, 3, -557),
  // From the ship to the deck in front of the fan. The last joins the two rows.
  lamp(-34, -3, -516, -30, -519),
  lamp(-59, 5, -546, -55, -548),
  lamp(-86, -2, -562, -82, -560),
  lamp(-24, 8, -554, -21, -550),
  mirror,
];

/** Where Pom can hold on, from the middle of each kind before it is turned. */
const GRIPS: Record<FloatKind, Vector3[]> = {
  lid: ring(3.3, 14),
  lamp: ring(1.4, 6),
  comb: Array.from({ length: 9 }, (_, i) => new Vector3((i - 4) * 1.95, 0, 0)),
  mirror: Array.from({ length: 5 }, (_, i) => new Vector3((i - 2) * 1.5, 0, 0)),
};
function ring(radius: number, count: number) {
  return Array.from({ length: count }, (_, i) => new Vector3(Math.cos((i / count) * Math.PI * 2) * radius, 0, Math.sin((i / count) * Math.PI * 2) * radius));
}

/** How far a chimney ends under its lid. */
export const GAP = 4.2;
/** The chimney under a lid. */
export function chimneyUnder(i: number) {
  const { kind, at } = floats[i];
  return kind === "lid" ? { x: at.x, z: at.z, top: at.y - GAP, radius: 2.1 } : null;
}
const round = (surface: string, y: number, wide: number, high: number): Shape[] =>
  [0, 1, 2].map((i) => (place) => {
    const box = part(surface, 0, y + high / 2, 0, wide * 0.94, high, wide * 0.42)(place);
    box.turn.multiply(new Quaternion().setFromAxisAngle(UP, (i * Math.PI) / 3));
    return box;
  });
const UP = new Vector3(0, 1, 0);
export const FLOAT_SHAPES: Record<string, Shape[]> = {
  "float-lid": [...round("steel", 0.05, 6, 0.9), ...round("steel", 0.95, 3.6, 0.85)],
  "float-lamp": [...round("canvas", 3.1, 5, 1.6), ...round("canvas", 4.7, 7.2, 4), ...round("canvas", 8.7, 4.6, 1.8)],
  "float-comb": [part("copper", 0, 0.5, 0, 16, 0.8, 0.9), part("net", 0, 3.8, 0, 14.6, 5.8, 0.1), part("canvas", 0, 8.1, 0, 14, 2.4, 2.4)],
  "float-chimney": [...round("brick", -1.3, 3.5, 1.3), ...round("brick", -8, 3.9, 6.7)],
  "float-mirror": [
    ...round("canvas", 11.9, 10, 6.2),
    // The glass leans as it does in the model.
    (place) => {
      const box = part("iron", 0, BAR, 0, 5.4, 5.4, 0.5)(place);
      box.turn.multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), TIPPED));
      return box;
    },
    part("rail", 0, 0, 0, 6.8, 0.18, 0.18),
  ],
  "float-winch": [part("concrete", 0, 0.3, 0, 1.7, 0.6, 1.3), part("iron", 0, 1.05, 0, 1.4, 0.9, 0.9)],
  "float-shaft": [...round("brick", -1, 4.2, 1)],
  "float-drain": [part("copper", 0, -0.3, 0, 0.4, 0.6, 0.4)],
  "float-pile": [part("wood", 0, -1.5, 0, 0.6, 4.4, 0.6)],
};

/** Puts up what stands still under them, and says where Pom can hold on. */
export function layOutFloats({ put, place, light, holds, nextBeam, solid }: Tools) {
  floats.forEach((float, i) => {
    const { kind, at, turn, foot } = float;
    const rest = matrixAt({ x: at.x, y: at.y, z: at.z, turn });
    solid.push(...FLOAT_SHAPES[`float-${kind}`].map((shape) => shape(rest)));
    const beam = nextBeam();
    const chimney = chimneyUnder(i);
    for (const grip of GRIPS[kind]) holds.push({ point: grip.clone().applyMatrix4(rest), beam, float: i, grip, ...(chimney && { chimney }) });
    if (kind === "lid") {
      const top = at.y - GAP;
      put("float-chimney", { x: at.x, y: top, z: at.z, turn });
      const shaft = matrixAt({ x: at.x, y: top - 8, z: at.z, turn });
      place("float-shaft", shaft.scale(new Vector3(1, top - 8 - foot.y, 1)));
    }
    if (kind === "comb") put("float-drain", { x: foot.x, y: foot.y, z: foot.z, turn });
    if (kind === "mirror") for (const { foot: { x, y, z } } of WINCHES) put("float-winch", { x, y, z, turn: Math.atan2(at.x - x, at.z - z) });
    if (kind === "lamp") {
      put("float-pile", { x: foot.x, y: foot.y, z: foot.z, turn });
      light(at.x, at.y - 0.9, at.z, 16, AMBER, 1.4);
    }
  });
}

/** How far a float is from where it rests, and how it leans, as the way it turns times how far. Each with its speed. */
export type Buoy = { shift: Vector3; drift: Vector3; lean: Vector3; spin: Vector3 };
export const createBuoys = (): Buoy[] => floats.map(() => ({ shift: new Vector3(), drift: new Vector3(), lean: new Vector3(), spin: new Vector3() }));

const arm = new Vector3();
const goal = new Vector3();
const spring = (value: Vector3, speed: Vector3, to: Vector3, beat: number, calm: number, most: number, dt: number) => {
  // The harder the pull, the less there is left to give.
  to.divideScalar(1 + to.length() / most);
  speed.addScaledVector(to.sub(value), beat * beat * dt).multiplyScalar(1 - 2 * calm * beat * dt);
  value.addScaledVector(speed, dt);
  const far = value.length();
  if (far <= most) return;
  // It has nothing more to give, and stops there.
  value.multiplyScalar(most / far);
  speed.addScaledVector(value, -Math.max(0, speed.dot(value)) / (most * most));
};
/** Moves a float on. `pull` is what hangs from the point `hook`, in times the weight of Pim, or nothing. */
export function stepBuoy(i: number, buoy: Buoy, dt: number, hook?: Vector3, pull?: Vector3) {
  const { shift, drift, lean, spin } = buoy;
  const { sink, sway, tip, beat, calm } = GIVE[floats[i].kind];
  goal.set(0, 0, 0);
  if (pull) goal.set(pull.x * sway, pull.y * sink, pull.z * sway);
  spring(shift, drift, goal, beat, calm, FURTHEST.shift, dt);
  goal.set(0, 0, 0);
  if (hook && pull) goal.copy(arm.subVectors(hook, floats[i].at).sub(shift)).cross(pull).setY(0).multiplyScalar(tip);
  spring(lean, spin, goal, beat * 1.15, calm, FURTHEST.tip, dt);
}
/** The knock of a catch at `speed` along the line. */
export function jolt(i: number, buoy: Buoy, speed: Vector3) {
  buoy.drift.addScaledVector(speed, GIVE[floats[i].kind].jolt);
}

const tilt = new Quaternion();
const way = new Vector3();
export type Pose = { position: Vector3; turn: Quaternion };
/** Where a float is at a moment. It never hangs quite still. */
export function poseFloat(i: number, buoy: Buoy, time: number, position: Vector3, turn: Quaternion) {
  const { kind, at, turn: facing } = floats[i];
  const { bob, rock, beat } = GIVE[kind];
  const t = time * beat * 0.3 + i * 2.4;
  position.copy(at).add(buoy.shift);
  position.y += bob * Math.sin(t);
  way.copy(buoy.lean);
  way.x += rock * Math.sin(t * 0.83 + 1);
  way.z += rock * Math.cos(t * 0.71);
  const far = way.length();
  turn.setFromAxisAngle(UP, facing).premultiply(tilt.setFromAxisAngle(far ? way.divideScalar(far) : UP, far));
}

/** The middle of the mirror's glass and the way it faces, for a mirror in this pose. */
export function glassOf({ position, turn }: Pose, glass: Vector3, out: Vector3) {
  glass.set(0, BAR, 0).applyQuaternion(turn).add(position);
  out.set(0, -Math.sin(TIPPED), Math.cos(TIPPED)).applyQuaternion(turn);
}

const middle = new Vector3();
const turned = new Quaternion();
/** Where a spot on a float is at a moment. `grip` is how far it is from the middle of the float, before the float is turned. */
export function onFloat(i: number, buoy: Buoy, time: number, grip: Vector3, out: Vector3) {
  poseFloat(i, buoy, time, middle, turned);
  return out.copy(grip).applyQuaternion(turned).add(middle);
}
