// The mirrors of the light well: where they stand and how they turn.
import { MathUtils, Matrix4, Quaternion, Vector3 } from "three";
import { type Aim, WEATHERS, type WeatherName, aimedAt, along, sunOf } from "../../look/weather";
import type { Box } from "../../world/level";
import { part } from "../../world/shapes";
import type { Mover } from "../place";
import { DECK, at, bar } from "./kit";
import { WELL } from "./middle";

/** Two arcs of mirrors on the deck, east and west, leave the view from the start open. In degrees, from the right toward inland.
 * They keep far enough from each other, the arches, the railing of the well and the workshop's stair to turn past them all. */
const ARCS = [4, 42, 142, 176, 205, 234, 306, 335];
/** The one next to the workshop's stair. */
const BY_STAIR = 2;
/** The mirrors on the deck: how far from the middle of the well, how high the hub is that each turns about, how far in front of it the glass lies, and the size of the glass. */
export const ON_DECK = { r: 10, hub: DECK + 3.3, off: 0.5, wide: 3, high: 3.6 };
/** The chandelier: its height, and how far in and out its mirrors go. */
export const CHANDELIER = { y: 51, inner: 3, outer: 6.9 };

/** A spot around the well, by its angle in degrees. */
export const aroundWell = (degrees: number, r: number, y: number) => {
  const a = MathUtils.degToRad(degrees);
  return at(WELL.x + r * Math.cos(a), y, WELL.z + r * Math.sin(a));
};

/** Flat glass around a middle. `up` runs up it and `across` over it, and `low` and `high` are half its width at the foot and at the head. */
export type Mirror = { middle: Vector3; out: Vector3; up: Vector3; across: Vector3; half: number; low: number; high: number };
const mirror = (middle: Vector3, facing: Vector3, height: number, low: number, high: number, top: Vector3): Mirror => {
  const out = facing.clone().normalize(), up = top.clone().addScaledVector(out, -top.dot(out)).normalize();
  return { middle, out, up, across: up.clone().cross(out), half: height / 2, low, high };
};
/** A point on the glass, for `i` across and `j` up from -1 to 1, and `off` meters in front of it. */
export const onGlass = ({ middle, out, up, across, half, low, high }: Mirror, i: number, j: number, off = 0) =>
  middle.clone().addScaledVector(across, i * MathUtils.lerp(low, high, (j + 1) / 2)).addScaledVector(up, j * half).addScaledVector(out, off);

/** The iron around a mirror and behind it, and the plates that close its back, which are what Pim bumps into. */
export function frameOf(glass: Mirror, thick: number) {
  const iron = (a: Vector3, b: Vector3, wide: number, deep: number) => bar("deck_steel", a, b, wide, deep, glass.out);
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => onGlass(glass, i, j, -0.05));
  // The chandelier's mirrors widen outward, so they take a few steps.
  const parts = glass.low === glass.high ? 1 : 4;
  return {
    bars: [
      ...corners.map((corner, k) => iron(corner, corners[(k + 1) % 4], thick, 0.14)),
      ...[-0.4, 0.4].map((j) => iron(onGlass(glass, -1, j, -0.14), onGlass(glass, 1, j, -0.14), 0.12, 0.12)),
      ...[-0.66, 0.66].map((s) => iron(onGlass(glass, s, -1, -0.15), onGlass(glass, s, 1, -0.15), 0.1, 0.1)),
    ],
    backs: Array.from({ length: parts }, (_, k) =>
      bar("steel", onGlass(glass, 0, (2 * k) / parts - 1, -0.06), onGlass(glass, 0, (2 * (k + 1)) / parts - 1, -0.06), 2 * MathUtils.lerp(glass.low, glass.high, (k + 0.5) / parts), 0.1, glass.out)),
  };
}
/** The plate as it is drawn: thinner than Pim feels it, so that it stays behind the glass. */
export const plate = (back: Box, out: Vector3): Box => ({ ...back, half: back.half.clone().setY(0.03), center: back.center.clone().addScaledVector(out, -0.02), surface: "iron" });

/** The fixed mirrors. Each splits the angle between its own mirror on the deck and straight down. */
export const hanging = ARCS.map((angle, i) => {
  const { y, inner, outer } = CHANDELIER, middle = aroundWell(22.5 + 45 * i, (inner + outer) / 2, y);
  const down = aroundWell(angle, ON_DECK.r, DECK + 3).sub(middle).normalize().add(at(0, -1, 0));
  const [low, high] = [inner, outer].map((r) => r * Math.tan(Math.PI / 8) - 0.08);
  return mirror(middle, down, outer - inner, low, high, middle.clone().sub(at(WELL.x, y, WELL.z)));
});

/** The hubs that the mirrors on the deck turn about, on top of their posts. */
export const hubs = ARCS.map((angle) => aroundWell(angle, ON_DECK.r, ON_DECK.hub));
/** A mirror on the deck and its axle, in its own space around the hub: x across the glass, y up it and z the way it faces. */
export const TURNING = {
  glass: mirror(at(0, 0, ON_DECK.off), at(0, 0, 1), ON_DECK.high, ON_DECK.wide / 2, ON_DECK.wide / 2, at(0, 1, 0)),
  solid: [part("steel", 0, 0, ON_DECK.off - 0.06, ON_DECK.wide + 0.1, ON_DECK.high + 0.1, 0.1), part("steel", 0, 0, 0, 2.1, 0.2, 0.2)],
};

const UP = at(0, 1, 0), OUT = at(0, 0, 1);
/** Which way a mirror faces to send the light of a sun up to its own mirror in the chandelier: halfway between the two. The glass lies in front of the hub, so where it is depends on that too. */
function facing(i: number, sun: Vector3) {
  const out = UP.clone(), middle = new Vector3();
  for (let k = 0; k < 6; k++) {
    middle.copy(hubs[i]).addScaledVector(out, ON_DECK.off);
    out.subVectors(hanging[i].middle, middle).normalize().add(sun).normalize();
  }
  return out;
}
/** A mirror that faces `out`, brought there the short way from facing the chandelier and then rolled in its own plane. */
function rolled(i: number, out: Vector3, roll: number, turn: Quaternion) {
  const chandelier = hanging[i].middle.clone().sub(hubs[i]).normalize(), step = new Quaternion();
  return turn.setFromUnitVectors(chandelier, out).multiply(step.setFromUnitVectors(OUT, chandelier)).multiply(step.setFromAxisAngle(OUT, roll));
}

type Rest = Record<WeatherName, { roll: number; turn: Quaternion }>;
/** How a mirror stands in each weather, with its edges level. The glass looks the same upside down, so each is taken the way around that lies nearest the others. */
function restsOf(i: number): Rest {
  const all = (Object.keys(WEATHERS) as WeatherName[]).map((name) => {
    const out = facing(i, sunOf(name)), { across, up } = mirror(hubs[i], out, 1, 1, 1, UP);
    const level = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(across, up, out));
    const { z, w } = rolled(i, out, 0, new Quaternion()).invert().multiply(level);
    return { name, out, roll: MathUtils.euclideanModulo(2 * Math.atan2(z, w), Math.PI) };
  }).sort((a, b) => a.roll - b.roll);
  // Half a turn is all there is to choose from, and it is cut open where it is emptiest. Next to the workshop's stair that would swing a corner into its railing.
  const gap = (k: number) => (k ? all[k].roll - all[k - 1].roll : all[0].roll + Math.PI - all[all.length - 1].roll);
  const first = i === BY_STAIR ? all.findIndex(({ name }) => name === "afternoon") : all.reduce((best, _, k) => (gap(k) > gap(best) ? k : best), 0);
  return Object.fromEntries(all.map(({ name, out, roll }, k) => {
    const own = k < first ? roll + Math.PI : roll;
    return [name, { roll: own, turn: rolled(i, out, own, new Quaternion()) }];
  })) as Rest;
}
let rests: Rest[] | undefined;
/** How a mirror on the deck is turned. It faces halfway between the sun it is pointed at and the chandelier all the way from one sun to the next. */
export function turnOf(i: number, aim: Aim, turn: Quaternion) {
  // The weathers are not there yet while the places load.
  const rest = (rests ??= hubs.map((_, i) => restsOf(i)))[i], t = along(aim);
  if (t === 1) return turn.copy(rest[aim.to].turn);
  return rolled(i, facing(i, aimedAt(aim)), MathUtils.lerp(rest[aim.from].roll, rest[aim.to].roll, t), turn);
}
/** The glass of a mirror on the deck, where it stands when it is pointed at `aim`. */
export function standing(i: number, aim: Aim): Mirror {
  const turn = turnOf(i, aim, new Quaternion()), { middle, out, up, across, ...size } = TURNING.glass;
  const [o, u, a] = [out, up, across].map((way) => way.clone().applyQuaternion(turn));
  return { middle: middle.clone().applyQuaternion(turn).add(hubs[i]), out: o, up: u, across: a, ...size };
}
/** They turn in the same steps as Pim moves in, so their iron is always where it is drawn. */
export const mirrors: Mover[] = hubs.map((hub, i) => ({
  course(_, position, turn, aim) {
    position.copy(hub);
    turnOf(i, aim, turn);
  },
  shapes: TURNING.solid,
  grips: [],
  reach: 0,
  line: 0,
}));
