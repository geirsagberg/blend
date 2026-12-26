import { expect, test } from "bun:test";
import { Quaternion, Vector3 } from "three";
import { createPlayer, step } from "../movement/player";
import { CARS, CAR_HALF, TRAINS, TRAIN_SPEED, TUNNELS, branch, placeCar } from "./level";

const [at, ahead, spot, turn] = [new Vector3(), new Vector3(), new Vector3(), new Quaternion()];

/** The first moment when the middle of a train passes a spot on the branch, and which train it is. */
function passing(along: number) {
  branch.at(along, spot);
  for (let time = 0; time < 900; time += 0.25) for (let train = 0; train < TRAINS; train++) {
    placeCar(train, 2, time, at, turn);
    if (at.distanceTo(spot) < 5) return { train, time };
  }
  throw new Error(`No train passes ${along}`);
}

test("Pim can stand on any car of a train all the way through every tunnel", () => {
  for (const [mouth, end] of TUNNELS) {
    const { train, time } = passing(mouth - 60);
    for (let car = 0; car < CARS; car++) {
      placeCar(train, car, time, at, turn);
      placeCar(train, car, time + 0.01, ahead, turn);
      const pim = createPlayer(at.clone().add(new Vector3(0, 2 * CAR_HALF.y + 0.05, 0)));
      pim.time = time;
      pim.velocity.copy(ahead).sub(at).divideScalar(0.01);
      for (let i = 0; i < (120 * (end - mouth + 120)) / TRAIN_SPEED; i++) step(pim, { move: { x: 0, y: 0 }, yaw: 0, pitch: 0, jump: false, hook: false });
      placeCar(train, car, pim.time, at, turn);
      expect(pim.position.distanceTo(at.setY(at.y + 2 * CAR_HALF.y))).toBeLessThan(3);
    }
  }
});
