import { expect, test } from "bun:test";
import { Vector3 } from "three";
import { STEP, createPlayer, step } from "../movement/player";
import { city } from "./city";
import { GROUND, STREET } from "./level";

/** Runs down a street towards -z, swings from a beam across it, and says how that went. */
function swingFrom(beam: Vector3, x: number) {
  const pim = createPlayer(new Vector3(x, GROUND, beam.z + 16));
  let caught = false, lowest = 9, speed = 0;
  for (let i = 0; i < 4 / STEP && !speed; i++) {
    const ahead = pim.position.z - beam.z;
    step(pim, { yaw: 0, pitch: 0.35, move: { x: 0, y: 1 }, jump: ahead < 9 && ahead > 8, hook: ahead < 9 && ahead > -4.5 });
    caught ||= !!pim.rope;
    if (pim.rope?.taut) lowest = Math.min(lowest, pim.position.y - GROUND);
    for (const event of pim.events) if (event.kind === "release") speed = event.speed;
  }
  expect(caught).toBe(true);
  expect(lowest).toBeGreaterThan(0.2);
  expect(speed).toBeGreaterThan(12);
}
const over = (x: number, from: number, to: number) => city.holds.find(({ point }) => point.y > GROUND + 7 && point.y < STREET + 16 && Math.abs(point.x - x) < 1.5 && point.z > from && point.z < to)!;

test("a run down a mill street swings from the girder over it, faster than it came and clear of the ground", () => {
  // The girder over the road by the east mills.
  const beam = over(89, -30, 0);
  expect(beam).toBeDefined();
  swingFrom(beam.point, 89);
});

test("a street between mills whose piers do not line up has a span to swing from as well", () => {
  const beam = over(42, 80, 90);
  expect(beam).toBeDefined();
  swingFrom(beam.point, 42);
});
