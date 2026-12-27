// Who is out in the city: groups that stand and talk, people on their way somewhere, and football players. No rendering here.
import { Vector3 } from "three";
import { city } from "./city";
import { random } from "./place";

/** Dressed for the terraces, and for the wet streets under them. */
const SOLAR = ["keeper", "striker", "walker", "bather"];
const STEAM = ["docker", "stoker", "walker", "bather"];

/** Those with a name. Each has a pose of their own and things to carry, from `models/cast.py`. */
export const NAMED = ["ama", "halibut", "oma"];
export const PEOPLE = [...new Set([...SOLAR, ...STEAM, ...NAMED])];

/** Up one side of a line and down the other, `wide` meters apart. */
export type Round = { from: Vector3; to: Vector3; wide: number };
export type Person = {
  who: string;
  at: Vector3;
  turn: number;
  scale: number;
  /** Shifts the clip, so that no two move in step. */
  beat: number;
  move: "walk" | "run" | "standing_relax" | "fold_arms" | "stand";
  round?: Round;
};

/** Where someone is who has gone `way` meters along a round, and which way they face. */
export function along({ from, to, wide }: Round, way: number) {
  const line = to.clone().sub(from);
  const long = line.length();
  line.divideScalar(long);
  const side = new Vector3(line.z, 0, -line.x).normalize();
  const half = wide / 2;
  const bend = Math.PI * half;
  const s = ((way % (2 * (long + bend))) + 2 * (long + bend)) % (2 * (long + bend));
  const back = s >= long + bend;
  const here = back ? s - long - bend : s;
  const lap = back ? -1 : 1;
  const start = back ? to : from;
  // The turn at the end is a half circle.
  const a = Math.max(0, here - long) / half;
  const out = Math.min(here, long) + Math.sin(a) * half;
  const at = start.clone().addScaledVector(line, lap * out).addScaledVector(side, lap * half * Math.cos(a));
  at.y = Math.min(Math.max(from.y, to.y), Math.max(Math.min(from.y, to.y), at.y));
  const heading = line.clone().multiplyScalar(lap * Math.cos(a)).addScaledVector(side, -lap * Math.sin(a));
  return { at, turn: Math.atan2(-heading.x, -heading.z) };
}

function invite() {
  const roll = random(5);
  const pick = <T>(list: T[]) => list[Math.floor(roll() * list.length)];
  const wardrobe = (y: number) => (y > 20 ? SOLAR : STEAM);
  const people: Person[] = [];
  const add = (person: Omit<Person, "scale" | "beat" | "turn"> & { turn?: number }) => people.push({ turn: 0, scale: 0.97 + roll() * 0.06, beat: roll() * 200, ...person });

  for (const { at, room } of city.crowds) {
    const count = 3 + Math.floor(roll() * 2);
    // Nobody meets themselves.
    const first = Math.floor(roll() * 4);
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + roll() * 0.6;
      const r = room + roll() * 0.5;
      const who = wardrobe(at.y)[(first + i) % 4];
      add({ who, at: new Vector3(at.x + Math.sin(a) * r, at.y, at.z + Math.cos(a) * r), turn: a + roll() - 0.5, move: roll() < 0.35 ? "fold_arms" : "standing_relax" });
    }
  }
  for (const round of city.rounds) add({ who: pick(wardrobe(round.from.y)), at: round.from, move: "walk", round });
  // Football on the pitch between two goals.
  for (let i = 0; i < 8; i++) {
    const z = -84 + (i - 3.5) * 1.7;
    const end = 4 + roll() * 4;
    const skew = (roll() - 0.5) * 3;
    const round = { from: new Vector3(-end, 38, z - skew), to: new Vector3(roll() * end, 38, z + skew), wide: 1.6 };
    add({ who: i % 2 ? "walker" : "striker", at: round.from, move: "run", round });
  }
  for (const { who, at, turn } of city.known) people.push({ who, at, turn, scale: 1, beat: 0, move: NAMED.includes(who) ? "stand" : "fold_arms" });
  return people;
}
export const people = invite();
