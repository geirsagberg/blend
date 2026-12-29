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

test("Pim walks up the steps from the weir's bridge onto the walk through each tunnel", () => {
  // The mouths on either side of the weir, and the way along the branch from the bridge into each.
  for (const [mouth, way] of [[TUNNELS[1][1], -1], [TUNNELS[2][0], 1]]) {
    const inward = branch.at(mouth + way, new Vector3()).sub(branch.at(mouth, new Vector3())).setY(0).normalize();
    // The walk is on the right of the way the trains go.
    const aside = new Vector3(-inward.z, 0, inward.x).multiplyScalar(2.85 * way);
    const pim = createPlayer(branch.at(mouth - way * 5, new Vector3()).add(aside));
    const yaw = Math.atan2(-inward.x, -inward.z);
    for (let i = 0; i < 130; i++) step(pim, { move: { x: 0, y: 1 }, yaw, pitch: 0, jump: false, hook: false });
    const rail = branch.at(mouth, new Vector3()).y;
    expect(pim.position.y - rail).toBeCloseTo(0.55, 1);
  }
});
