// In from the lower city, over the wall, under the pool on Pom's line, up to the balcony and across to the water.
import { along, people } from "../../world/people";
import type { Tour } from "../../capture/tours";
import { type Look, follow } from "../../capture/tours/legs";

/** `back` is what Pim looks at on the way back under the glass. */
const play = (back: Look) => () => follow([
  { look: [96, -18.6, -235.5], until: (p) => p.position.x > 87 },
  { look: [97.5, -20.5, -262], until: (p) => p.position.z < -243.87 },
  { look: [97.5, -20.5, -262], jump: true, until: (p) => p.position.z < -251 },
  { look: [101.5, -18, -290], until: (p) => p.position.z < -262 },
  { look: [101.5, -14.5, -285], jump: true, until: (_, since) => since > 0.2 },
  { look: [101.5, -14, -285], hook: true, until: (p) => !!p.rope && p.position.z < -281 && p.velocity.y > 5 },
  // Down on the far side, and around in one curve.
  { look: [103.5, -20, -302], until: (p) => p.grounded },
  // On the way back Pim looks up through the glass.
  { look: back, until: (p) => p.position.z > -272 },
  { look: [108.5, -13, -262], jump: true, until: (_, since) => since > 0.2 },
  { look: [106, -13, -258], hook: true, until: (p) => !!p.rope && p.position.z > -266 && p.position.y > -17.8 && p.velocity.y > 3 },
  // Over the rail onto the outer half of the balcony, with the eyes already on the railway.
  { look: [114, -15, -264], until: (p, since) => p.position.x > 108.8 || since > 1 },
  { look: [88, 10, -280], until: (_, since) => since > 0.6 },
  { look: [88, 10, -280], run: false, until: (p) => p.grounded },
  // From the balcony, a line on the railway's bridge carries Pim over the front of the pool.
  { look: [88, 10, -280], run: false, until: (_, since) => since > 0.6 },
  { look: [88, 10, -280], jump: true, until: (_, since) => since > 0.2 },
  { look: [88, 10, -280], hook: true, until: (p) => !!p.rope && p.position.x < 96 },
  { look: [91.2, -10, -285], until: (p) => p.position.z < -279 },
  { look: [103, -12, -287], run: false, until: () => false },
], -Math.PI / 2, 0.05);

export const baths: Tour = {
  start: [46, -24, -239.5],
  length: 20,
  createBot: play([104.5, -4, -266]),
};

/** Meters per second, from how far a stroke in `models/swim.py` goes. */
const SWIMS = { rigger: 1.06, driver: 0.71 };
/** Under the pool, when both swimmers are out in the middle of it. Pim waits `LATE` seconds for that, and looks up at one after the other on the way back. */
const LATE = 8;
export const underSwimmers: Tour = {
  start: baths.start, length: baths.length + LATE,
  createBot() {
    const seen = (who: keyof typeof SWIMS, time: number) => {
      const { round, beat, scale } = people.find((one) => one.who === who)!;
      return along(round!, (time + beat) * SWIMS[who] * scale).at.toArray();
    };
    const run = play((p) => seen(p.position.z < -299 ? "driver" : "rigger", p.time))();
    return (p) => (p.time < LATE ? { move: { x: 0, y: 0 }, yaw: -Math.PI / 2, pitch: 0.05, jump: false, hook: false } : run(p));
  },
};
