// THROWAWAY: plays the cuts one after another, as a tour for `bun run capture --tour rope`.
import { Vector3 } from "three";
import type { Tour } from "../../game/capture/tours";
import type { Input, Player } from "../../game/movement/player";
import cuts from "./clip.json";
const revive = (_: string, v: any) => (typeof v?.x === "number" && typeof v.z === "number" ? new Vector3(v.x, v.y, v.z) : v);
const steps = cuts.map(({ inputs }) => inputs.length);
const play = (snug: boolean, wrap: boolean): Tour => ({
  start: [cuts[0].start.position.x, cuts[0].start.position.y, cuts[0].start.position.z],
  length: steps.reduce((a, b) => a + b) / 120,
  createBot() {
    let part = -1, at = 0;
    return (p: Player): Input => {
      if (part < 0 || (at >= steps[part] && part < cuts.length - 1)) {
        part++;
        at = 0;
        // The clip keeps its own clock, so what travels is elsewhere than in the recording.
        Object.assign(p, JSON.parse(JSON.stringify(cuts[part].start), revive), { time: p.time });
      }
      const [x, y, yaw, pitch, jump, hook] = cuts[part].inputs[Math.min(at++, steps[part] - 1)] as unknown as [number, number, number, number, boolean, boolean];
      return { move: { x, y }, yaw, pitch, jump, hook, snug, wrap };
    };
  },
});
export const rope = play(false, false);
/** The same keys, with both switches on. */
export const ropeBoth = play(true, true);
