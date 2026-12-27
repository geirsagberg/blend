import { expect, test } from "bun:test";
import { Vector3 } from "three";
import { STEP, createPlayer, step } from "../movement/player";
import { city } from "./city";
import { GROUND, STREET } from "./level";

test("a run down a mill street swings from the girder over it, faster than it came and clear of the ground", () => {
  // The girder over the road by the east mills.
  const beam = city.holds.find(({ point: { x, y, z } }) => y > GROUND + 7 && y < STREET + 16 && Math.abs(x - 89) < 1.5 && z > -30 && z < 0)!;
  expect(beam).toBeDefined();
  const pim = createPlayer(new Vector3(89, GROUND, beam.point.z + 16));
  let caught = false, lowest = 9, speed = 0;
  for (let i = 0; i < 4 / STEP && !speed; i++) {
    const ahead = pim.position.z - beam.point.z;
    step(pim, { yaw: 0, pitch: 0.35, move: { x: 0, y: 1 }, jump: ahead < 9 && ahead > 8, hook: ahead < 9 && ahead > -4.5 });
    caught ||= !!pim.rope;
    if (pim.rope?.taut) lowest = Math.min(lowest, pim.position.y - GROUND);
    for (const event of pim.events) if (event.kind === "release") speed = event.speed;
  }
  expect(caught).toBe(true);
  expect(lowest).toBeGreaterThan(0.2);
  expect(speed).toBeGreaterThan(12);
});
