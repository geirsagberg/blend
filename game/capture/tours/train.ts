// On the roof of a train: through the long tunnel, along the sea, over the weir and into the station.
import { Quaternion, Vector3 } from "three";
import { type Input, STEP } from "../../movement/player";
import { CAR_HALF, placeCar } from "../../world/level";
import type { Tour } from ".";

/** This train is about to enter the hill when the clock starts. */
const TRAIN = 4;
const at = new Vector3();
placeCar(TRAIN, 1, 0, at, new Quaternion());

/** From when Pim looks where: to the left of the way ahead, and up. */
const LOOKS = [[0, 0, 0], [4, -0.5, -0.05], [6.5, 0, 0.45], [8.5, 0, 0.05], [15, 0.9, 0], [18, 0.25, -0.1], [25, 0, 0.02], [29.5, 0.7, -0.1], [33, 0, 0.1]];
const turned = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

export const train: Tour = {
  start: [at.x, at.y + 2 * CAR_HALF.y + 0.05, at.z],
  length: 44,
  createBot() {
    const input: Input = { move: { x: 0, y: 0 }, yaw: 0, pitch: 0, jump: false, hook: false };
    let ahead: number | undefined;
    return ({ time, velocity }) => {
      const [, left, up] = LOOKS.findLast(([from]) => time >= from)!;
      if (Math.hypot(velocity.x, velocity.z) > 3) {
        const way = Math.atan2(-velocity.x, -velocity.z);
        if (ahead === undefined) input.yaw = way;
        ahead = way;
      }
      input.yaw += turned((ahead ?? 0) + left - input.yaw) * 3.5 * STEP;
      input.pitch += (up - input.pitch) * 3.5 * STEP;
      return input;
    };
  },
};
