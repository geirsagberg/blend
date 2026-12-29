import { MathUtils, Vector3 } from "three";
import type { Player } from "../../movement/player";
import { at, lower } from "./fan-works";
import type { Tour } from "../../capture/tours";

type Leg = {
  /** Where Pim runs to, and what Pim looks at on the way. */
  to: Vector3;
  look: Vector3;
  jump?: (p: Player) => boolean;
  /** Pom throws the hook on this leg and holds on. */
  hook?: boolean;
  /** When the next leg begins. Otherwise it is when Pim comes within `near` of `to`. */
  done?: (p: Player) => boolean;
  near?: number;
  /** Share of a sprint, for tight corners. */
  pace?: number;
};
const flat = (a: Vector3, b: Vector3) => Math.hypot(a.x - b.x, a.z - b.z);

/** How short Pom reels in the line, and how high Pim is when they let go. */
const [LINE, HIGH] = [18, -17.5];
/** In over the sea, a swing up to the broken gallery, the leap across it, then up the cliff and back in above. */
const LEGS: Leg[] = [
  { to: at(-9.5, -22.3, 19), look: at(-6, -8, 4) },
  { to: at(6, -18.6, 4.8), look: at(-3, -4, 11), hook: true, done: (p) => p.rope?.taut === true && p.position.y > at(0, HIGH, 0).y },
  { to: lower(-4), look: lower(9, 1.2), done: (p) => p.grounded, near: 0 },
  { to: lower(-2.2), look: lower(12, 1.4), near: 0.7 },
  { to: lower(8), look: at(23, -16.5, 20), jump: () => true, near: 2 },
  { to: lower(11.6), look: at(22, -16.2, 40), near: 1.2 },
  { to: at(21.4, -18.6, 23), look: at(27, -14, 44), near: 1 },
  { to: at(21.6, -18.6, 31), look: at(44, -8, 34), near: 0.5, pace: 0.42 },
  { to: at(24.6, -17.8, 31.7), look: at(50, -5, 32), near: 0.6, pace: 0.6 },
  { to: at(47.6, -7, 31.5), look: at(56, -4, 27), near: 0.8 },
  { to: at(49, -7, 29.9), look: at(38, -5, 38), near: 0.8, pace: 0.6 },
  { to: at(34, -7, 29.9), look: at(18, -6, 35), near: 1.6 },
  { to: at(28.4, -7, 30.1), look: at(12, -5.6, 28), near: 0.8, pace: 0.44 },
  { to: at(28.2, -7, 27), look: at(20, -5.4, 0), near: 1.4 },
  { to: at(28.2, -7, 13.2), look: at(22, -5.6, 0), near: 0.6 },
  { to: at(28.2, -7, 8.2), look: at(20, -6, 0), jump: () => true, near: 1 },
  { to: at(28.2, -7, 7.8), look: at(6, -4, -6), near: 0 },
];

export const fanTour: Tour = {
  start: at(-17.4, -22.3, 19).toArray(),
  length: 17,
  createBot() {
    let leg = 0;
    let facing: { yaw: number; pitch: number } | undefined;
    const turning = { yaw: 0, pitch: 0 };
    return (p) => {
      const now = LEGS[leg];
      if (leg + 1 < LEGS.length && (now.done ? now.done(p) : flat(p.position, now.to) < (now.near ?? 1))) leg++;
      const { to, look, jump, hook, pace = 1 } = LEGS[leg];
      // The eyes move ahead of the feet, and ease from one thing to the next.
      const towards = (spot: Vector3) => {
        const way = spot.clone().sub(p.position).setY(spot.y - p.position.y - 1.64);
        return { yaw: Math.atan2(-way.x, -way.z), pitch: Math.atan2(way.y, Math.hypot(way.x, way.z)) };
      };
      const wanted = towards(look);
      facing ??= towards(at(-3, -13, 0));
      for (const axis of ["yaw", "pitch"] as const) {
        const off = Math.atan2(Math.sin(wanted[axis] - facing[axis]), Math.cos(wanted[axis] - facing[axis]));
        turning[axis] += (off * 26 - turning[axis] * 10.2) / 120;
        facing[axis] += turning[axis] / 120;
      }
      const { yaw, pitch } = facing;
      const go = to.clone().sub(p.position).setY(0);
      // In the air Pim leans back in time to come down on the spot.
      if (!p.grounded && !p.rope) go.addScaledVector(p.velocity, -0.4).setY(0);
      // At the end Pim comes to rest.
      const rest = leg + 1 < LEGS.length ? 0 : 0.6;
      go.normalize().multiplyScalar(p.time < 0.6 ? 0 : pace * MathUtils.clamp((flat(p.position, to) - rest) / 1.2, 0, 1));
      return {
        yaw, pitch,
        move: { x: go.x * Math.cos(yaw) - go.z * Math.sin(yaw), y: -go.x * Math.sin(yaw) - go.z * Math.cos(yaw) },
        jump: !!jump?.(p) || (p.rope?.taut === true && p.rope.length > LINE),
        hook: !!hook,
      };
    };
  },
};
