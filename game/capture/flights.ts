// Routes for a camera that flies over the city without Pim, for films. `bun run capture --flight <name>` films one.
import { CatmullRomCurve3, MathUtils, Vector3 } from "three";
import { EYE, FEEL, type Input, type Player } from "../movement/player";
import { TOURS, type Tour } from "./tours";

const { clamp } = MathUtils;

/** Where the eyes are, and what they look at from there. */
type Key = { eye: [number, number, number]; look: [number, number, number] };
/** `fov` is the vertical field of view in degrees. `lands` is when Pim takes over, if they do. */
export type Flight = Tour & { fov: number; lands?: number };

/** `ease` starts and ends the flight at rest. Without it the speed is even, for a cut in the middle of the movement. `pace` is how fast an eased flight still goes at its end, in meters per second. It sets out at `from`, for a clip that begins there, so that the trains are where they should be. */
function flight(length: number, keys: Key[], { ease = false, pace = 0, fov = 50, from = 0 } = {}): Flight {
  const eyes = new CatmullRomCurve3(keys.map(({ eye }) => new Vector3(...eye)), false, "centripetal");
  const looks = new CatmullRomCurve3(keys.map(({ look }) => new Vector3(...look)), false, "centripetal");
  const [eye, look] = [new Vector3(), new Vector3()];
  return {
    start: keys[0].eye, length: from + length, fov,
    createBot: () => (p: Player): Input => {
      const t = clamp((p.time - from) / length, 0, 1);
      const along = eyes.getUtoTmapping(ease ? t * t * (3 - 2 * t + ((t - 1) * pace * length) / eyes.getLength()) : t, 0);
      eyes.getPoint(along, eye);
      looks.getPoint(along, look).sub(eye);
      p.position.copy(eye).y -= EYE;
      return { move: { x: 0, y: 0 }, yaw: Math.atan2(-look.x, -look.z), pitch: Math.atan2(look.y, Math.hypot(look.x, look.z)), jump: false, hook: false };
    },
  };
}

/** A flight that comes down into Pim's eyes, and goes on as a tour at the pace of a run. */
function into(before: Flight, tour: Tour): Flight {
  const lands = before.length;
  return {
    ...before, lands, length: lands + tour.length,
    createBot() {
      const [fly, run] = [before.createBot(), tour.createBot()];
      let landed = false;
      return (p) => {
        if (p.time < lands) {
          // The camera has no weather of its own, although it comes up out of the steam.
          if (p.time < lands - 4) p.sky.since = 0;
          return fly(p);
        }
        if (!landed) {
          landed = true;
          p.position.set(...tour.start);
          p.velocity.set(0, 0, -FEEL.runSpeed);
        }
        return run(p);
      };
    },
  };
}

export const arrive = (from: number) => into(flight(14.75, [
  { eye: [-20, 15, 190], look: [-6, 36, 60] },
  { eye: [-16, 26, 162], look: [0, 42, 50] },
  { eye: [-4, 62, 105], look: [0, 48, 0] },
  { eye: [0, 55, 73], look: [0, 41, -10] },
  { eye: [0, 43.4, 46], look: [0, 39.5, -20] },
  { eye: [0, 41.64, 30], look: [0, 38.64, -30] },
], { ease: true, pace: FEEL.runSpeed, fov: 70, from }), TOURS["over-stage"]);

export const FLIGHTS: Record<string, Flight> = {
  /** Up out of the steam behind the First Deck, over its lane, and down to where Pim starts, who runs on over the stage. */
  arrive: arrive(12),
  /** Down over the bridge and the crest of the weir, out over the bay, and around past the fan to the harbor and the city. */
  falls: flight(11, [
    { eye: [214, 26, -486], look: [120, -4, -590] },
    { eye: [184, 20, -520], look: [90, -8, -610] },
    { eye: [150, 6, -560], look: [60, -8, -650] },
    { eye: [112, -6, -592], look: [-10, -4, -640] },
    { eye: [70, 0, -606], look: [-60, 4, -560] },
    { eye: [36, 12, -596], look: [-20, 10, -440] },
    { eye: [14, 24, -576], look: [6, 14, -380] },
  ]),
  /** Away from Hillside Homes and up, until the whole city lies below. */
  leave: flight(24, [
    { eye: [120, 24, -70], look: [40, 20, -160] },
    { eye: [80, 40, -20], look: [0, 10, -200] },
    { eye: [40, 70, 60], look: [0, 0, -240] },
    { eye: [10, 110, 150], look: [0, 0, -260] },
  ], { ease: true }),
};
