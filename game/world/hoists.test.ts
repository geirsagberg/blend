import { expect, test } from "bun:test";
import { Quaternion, Vector3 } from "three";
import { STEP, createPlayer, step } from "../movement/player";
import { city } from "./city";
import { CARS, HOISTS, TRAINS, branch, placeCar } from "./level";

/** The first moment with no train near a spot, nor one on its way there. */
function quietAt(spot: Vector3) {
  const [at, turn] = [new Vector3(), new Quaternion()];
  const near = (time: number) => Array.from({ length: TRAINS * CARS }, (_, i) => i).some((i) => {
    placeCar(Math.floor(i / CARS), i % CARS, time, at, turn);
    return at.distanceTo(spot) < 26;
  });
  for (let time = 0; time < 900; time++) if (![0, 1, 2, 3, 4].some((later) => near(time + later))) return time;
  throw new Error("Trains never leave this spot alone");
}

test("Pom catches the hoist in every tunnel, and the swing carries Pim on along the track", () => {
  for (const { at, along, way } of HOISTS) {
    const middle = branch.at(along - way * 6, new Vector3());
    const beam = city.holds.find(({ point }) => Math.hypot(point.x - middle.x, point.z - middle.z) < 1.5 && point.y > middle.y + 7 && point.y < middle.y + 8)!;
    expect(beam, `Hoist at ${at.toArray().map(Math.round)}`).toBeDefined();
    // From the ballast deep in the tunnel, out towards the light.
    const from = branch.at(along - way * 16, new Vector3());
    const ahead = at.clone().sub(from);
    const pim = createPlayer(from.setY(from.y - 0.3));
    pim.time = quietAt(at);
    const yaw = Math.atan2(-ahead.x, -ahead.z);
    const out = ahead.setY(0).normalize();
    let caught = false, lowest = 9, speed = 0;
    for (let i = 0; i < 4 / STEP && !speed; i++) {
      const left = middle.clone().sub(pim.position).dot(out);
      const past = pim.rope ? pim.position.clone().sub(pim.rope.point).dot(out) : 0;
      step(pim, { yaw, pitch: 0.4, move: { x: 0, y: 1 }, jump: left < 6.5 && left > 5.5, hook: left < 6 && past < 2.5 });
      caught ||= pim.rope?.beam === beam.beam;
      if (pim.rope?.taut) lowest = Math.min(lowest, pim.position.y - middle.y);
      for (const event of pim.events) if (event.kind === "release") speed = event.speed;
    }
    expect(caught).toBe(true);
    expect(lowest).toBeGreaterThan(-0.2);
    expect(speed).toBeGreaterThan(9);
  }
});
