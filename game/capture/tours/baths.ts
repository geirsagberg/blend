// In from the lower city, over the wall, under the pool on Pom's line, up to the balcony and across to the water.
import { Vector3 } from "three";
import { EYE, type Input, type Player, STEP } from "../../movement/player";
import type { Tour } from "./index";

const angle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** One leg of the run: where to look, what to press, and when it is over. */
type Leg = { look: [number, number, number]; run?: boolean; jump?: boolean; hook?: boolean; until(p: Player, since: number): boolean };

const LEGS: Leg[] = [
  { look: [96, -18.6, -235.5], until: (p) => p.position.x > 87 },
  { look: [97.5, -20.5, -262], until: (p) => p.position.z < -243.87 },
  { look: [97.5, -20.5, -262], jump: true, until: (p) => p.position.z < -251 },
  { look: [101.5, -18, -290], until: (p) => p.position.z < -262 },
  { look: [101.5, -14.5, -285], jump: true, until: (_, since) => since > 0.2 },
  { look: [101.5, -14, -285], hook: true, until: (p) => !!p.rope && p.position.z < -281 && p.velocity.y > 5 },
  // Down on the far side, and around in one curve.
  { look: [103.5, -20, -302], until: (p) => p.grounded },
  { look: [104.5, -20, -270], until: (p) => p.position.z > -272 },
  { look: [108.5, -13, -262], jump: true, until: (_, since) => since > 0.2 },
  { look: [106, -13, -258], hook: true, until: (p) => !!p.rope && p.position.z > -266 && p.position.y > -17.8 && p.velocity.y > 3 },
  // Over the rail onto the outer half of the balcony, with the eyes already on the railway.
  { look: [108, -15, -265], until: (_, since) => since > 0.28 },
  { look: [88, 10, -280], until: (_, since) => since > 0.6 },
  { look: [88, 10, -280], run: false, until: (p) => p.grounded },
  // From the balcony, a line on the railway's bridge carries Pim over the front of the pool.
  { look: [88, 10, -280], run: false, until: (_, since) => since > 0.6 },
  { look: [88, 10, -280], jump: true, until: (_, since) => since > 0.2 },
  { look: [88, 10, -280], hook: true, until: (p) => !!p.rope && p.position.x < 96 },
  { look: [91.2, -10, -285], until: (p) => p.position.z < -279 },
  { look: [103, -12, -287], run: false, until: () => false },
];

export const baths: Tour = {
  start: [46, -24, -239.5],
  length: 20,
  createBot() {
    const input: Input = { move: { x: 0, y: 1 }, yaw: -Math.PI / 2, pitch: 0.05, jump: false, hook: false };
    let [leg, since, yawSpeed, pitchSpeed] = [0, 0, 0, 0];
    const goal = new Vector3();
    return (p) => {
      while (leg < LEGS.length - 1 && LEGS[leg].until(p, since)) {
        leg++;
        since = 0;
      }
      since += STEP;
      const { look, run = true, jump = false, hook = false } = LEGS[leg];
      // The head turns like a hand on a mouse: quick, smooth and never instant.
      goal.fromArray(look).sub(p.position);
      const yaw = angle(Math.atan2(-goal.x, -goal.z) - input.yaw);
      const pitch = Math.max(-0.9, Math.min(0.9, Math.atan2(goal.y - EYE, Math.hypot(goal.x, goal.z)))) - input.pitch;
      yawSpeed += (yaw * 60 - yawSpeed * 15.5) * STEP;
      pitchSpeed += (pitch * 60 - pitchSpeed * 15.5) * STEP;
      input.yaw += yawSpeed * STEP;
      input.pitch += pitchSpeed * STEP;
      input.move.y = run ? 1 : 0;
      input.jump = jump;
      input.hook = hook;
      return input;
    };
  },
};
