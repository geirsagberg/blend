// Swings where the line folds over an edge, so that the arc tightens and throws Pim on. They begin inside another tour.
import { MathUtils } from "three";
import { type Input, type Player, STEP } from "../../movement/player";
import type { Tour } from ".";

const turned = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** Leaves the tour `at` some moment, throws the line at `yaw` and `pitch` after a `wait`, and lets go `off` seconds after leaving. While Pim swings and flies, the eyes follow the way they move. */
export function fold(tour: Tour, { at, yaw, pitch, wait, off, jump = false, length }: { at: number; yaw: number; pitch: number; wait: number; off: number; jump?: boolean; length: number }): Tour {
  return {
    start: tour.start, length,
    createBot() {
      const before = tour.createBot();
      let input: Input | undefined;
      let [since, yawSpeed, pitchSpeed] = [0, 0, 0];
      return (p: Player) => {
        if (!input || p.time < at) return (input = { ...before(p) });
        const { x, y, z } = p.velocity, pace = Math.hypot(x, z);
        const [toYaw, toPitch] = p.rope || since > off ? [pace > 6 ? Math.atan2(-x, -z) : input.yaw, MathUtils.clamp(Math.atan2(y, pace) * 0.6, -0.5, 0.5)] : [yaw, pitch];
        yawSpeed += (turned(toYaw - input.yaw) * 60 - yawSpeed * 15.5) * STEP;
        pitchSpeed += ((toPitch - input.pitch) * 60 - pitchSpeed * 15.5) * STEP;
        input = { move: { x: 0, y: 1 }, yaw: input.yaw + yawSpeed * STEP, pitch: input.pitch + pitchSpeed * STEP, jump: jump && since < 0.2, hook: since > wait && since < off };
        since += STEP;
        return input;
      };
    },
  };
}
