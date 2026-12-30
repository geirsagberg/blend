// Routes for a camera that flies over the city without Pim, for films. `bun run capture --flight <name>` films one.
import { CatmullRomCurve3, Vector3 } from "three";
import { EYE, type Input, type Player } from "../movement/player";
import type { Tour } from "./tours";

/** Where the eyes are, and what they look at from there. */
type Key = { eye: [number, number, number]; look: [number, number, number] };
/** `ease` starts and ends the flight at rest. Without it the speed is even, for a cut in the middle of the movement. `fov` is the vertical field of view in degrees. */
export type Flight = Tour & { fov: number };

function flight(length: number, keys: Key[], { ease = false, fov = 50 } = {}): Flight {
  const eyes = new CatmullRomCurve3(keys.map(({ eye }) => new Vector3(...eye)), false, "centripetal");
  const looks = new CatmullRomCurve3(keys.map(({ look }) => new Vector3(...look)), false, "centripetal");
  const [eye, look] = [new Vector3(), new Vector3()];
  return {
    start: keys[0].eye, length, fov,
    createBot: () => (p: Player): Input => {
      const t = Math.min(1, p.time / length);
      const along = eyes.getUtoTmapping(ease ? t * t * (3 - 2 * t) : t, 0);
      eyes.getPoint(along, eye);
      looks.getPoint(along, look).sub(eye);
      p.position.copy(eye).y -= EYE;
      return { move: { x: 0, y: 0 }, yaw: Math.atan2(-look.x, -look.z), pitch: Math.atan2(look.y, Math.hypot(look.x, look.z)), jump: false, hook: false };
    },
  };
}

export const FLIGHTS: Record<string, Flight> = {
  /** Up out of the steam behind the First Deck, over its lane, and down to where Pim starts. It ends at Pim's own view. */
  arrive: flight(12, [
    { eye: [-20, 15, 190], look: [-6, 36, 60] },
    { eye: [-16, 26, 162], look: [0, 42, 50] },
    { eye: [-4, 62, 105], look: [0, 48, 0] },
    { eye: [0, 56, 72], look: [0, 41, -20] },
    { eye: [0, 41.64, 30], look: [0, 39.5, -30] },
  ], { ease: true, fov: 70 }),
  /** From the quay over the ship on its stilts and out past the great fan, towards the sun over the sea. */
  shore: flight(9, [
    { eye: [40, 8, -415], look: [-30, 4, -520] },
    { eye: [26, 14, -455], look: [-60, 4, -540] },
    { eye: [0, 16, -500], look: [-70, 2, -580] },
    { eye: [-14, 12, -550], look: [-20, 4, -680] },
    { eye: [0, 14, -620], look: [50, 14, -800] },
  ]),
  /** Down over the bridge and the crest of the weir, out to the open sea. */
  falls: flight(6, [
    { eye: [214, 26, -486], look: [120, -4, -590] },
    { eye: [184, 20, -520], look: [90, -8, -610] },
    { eye: [150, 6, -560], look: [60, -8, -650] },
    { eye: [112, -8, -592], look: [10, -6, -700] },
  ]),
  /** Away from Hillside Homes and up, until the whole city lies below. */
  leave: flight(15, [
    { eye: [120, 24, -70], look: [40, 20, -160] },
    { eye: [80, 40, -20], look: [0, 10, -200] },
    { eye: [40, 70, 60], look: [0, 0, -240] },
    { eye: [10, 110, 150], look: [0, 0, -260] },
  ], { ease: true }),
};
