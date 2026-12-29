// The mirrors of the light well: where they stand and how they turn. The same numbers are in `concepts/places/first-deck/blockout/well.py`.
import { MathUtils, Vector3 } from "three";
import { DECK, at } from "./kit";
import { WELL } from "./middle";

/** Two arcs of mirrors on the deck, east and west, leave the view from the start open. In degrees, from the right toward inland. */
const ARCS = [6, 39, 141, 174, 201, 228, 312, 339];
/** The mirrors on the deck: how far from the middle of the well, how high, and their size. */
const ON_DECK = { r: 10, y: DECK + 3, wide: 3, high: 3.6 };
/** The chandelier: its height, and how far in and out its mirrors go. */
export const CHANDELIER = { y: 51, inner: 3, outer: 6.9 };
/** Toward the sun in the afternoon, from the angles in `weather.ts`. */
const [ROUND, UP] = [52, 24].map(MathUtils.degToRad);
const SUN = at(Math.sin(ROUND) * Math.cos(UP), Math.sin(UP), -Math.cos(ROUND) * Math.cos(UP));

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

/** The fixed mirrors. Each splits the angle between its own mirror on the deck and straight down. */
export const hanging = ARCS.map((angle, i) => {
  const { y, inner, outer } = CHANDELIER, middle = aroundWell(22.5 + 45 * i, (inner + outer) / 2, y);
  const down = aroundWell(angle, ON_DECK.r, ON_DECK.y).sub(middle).normalize().add(at(0, -1, 0));
  const [low, high] = [inner, outer].map((r) => r * Math.tan(Math.PI / 8) - 0.08);
  return mirror(middle, down, outer - inner, low, high, middle.clone().sub(at(WELL.x, y, WELL.z)));
});
/** The mirrors on the deck. Each splits the angle between the sun and its mirror in the chandelier. */
export const standing = ARCS.map((angle, i) => {
  const middle = aroundWell(angle, ON_DECK.r, ON_DECK.y);
  return mirror(middle, hanging[i].middle.clone().sub(middle).normalize().add(SUN), ON_DECK.high, ON_DECK.wide / 2, ON_DECK.wide / 2, at(0, 1, 0));
});
