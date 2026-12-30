import { expect, test } from "bun:test";
import { Vector3 } from "three";
import { city } from "../world/city";
import { insideHill } from "../world/land";
import { movers, onMover } from "../world/movers";
import { random } from "../world/place";
import { moveSolids, near, solids, HILL } from "../world/solids";
import { trolley } from "../places/orchards/orchards";
import { crosses } from "./crosses";
import { overlap } from "./overlap";
import { BODY, type Input, STEP, createPlayer, step } from "./player";

const normal = new Vector3();
const buried = ({ x, y, z }: Vector3) => insideHill(x, y, z) || BODY.some((height) => near(x, z, x, z, 1).some((index) => index !== HILL && overlap(solids[index], new Vector3(x, y + height, z), 0.34, normal) > 0));

/** Throws Pim at what `aim` picks for a moment, holds the line for 8 seconds on random keys, and says which steps went through a solid and how many throws Pom caught. */
function throws(count: number, aim: (time: number, roll: () => number) => Vector3) {
  const roll = random(17), spread = (by: number) => (roll() - 0.5) * by;
  const through: string[] = [];
  let caught = 0;
  for (let i = 0; i < count; ) {
    const p = createPlayer();
    p.time = roll() * 22;
    moveSolids(p.time, p.sky.aim);
    const target = aim(p.time, roll);
    p.position.copy(target).add(new Vector3(spread(24), -4 - roll() * 8, spread(24)));
    if (buried(p.position)) continue;
    i++;
    p.grounded = false;
    p.sinceGround = 9;
    p.velocity.set(spread(20), spread(10), spread(20));
    let yaw = Math.atan2(p.position.x - target.x, p.position.z - target.z), hung = false;
    let keys: Omit<Input, "yaw"> = { move: { x: 0, y: 0 }, pitch: 0.5, jump: false, hook: true };
    const last = new Vector3();
    for (let at = 0; at < 8 / STEP; at++) {
      if (at % 60 === 0) {
        keys = { ...keys, move: { x: Math.round(spread(2)), y: Math.round(spread(2)) }, jump: roll() < 0.2, crouch: roll() < 0.2 };
        yaw += spread(0.6);
      }
      last.copy(p.position);
      const hangs = !!p.rope;
      step(p, { ...keys, yaw });
      if (p.events.some(({ kind }) => kind === "respawn")) break;
      if (!hangs || p.vault || p.climb) continue;
      hung = true;
      const box = crosses(last, p.position);
      if (box >= 0) through.push(`throw ${i}, step ${at}: ${solids[box].surface} at ${p.position.toArray().map((v) => v.toFixed(2))}`);
    }
    if (hung) caught++;
  }
  return { through, caught };
}

test("the line never takes Pim through a solid under the crate of the cable way", () => {
  const { through, caught } = throws(400, () => onMover(movers.indexOf(trolley), new Vector3(), new Vector3()));
  expect(through).toEqual([]);
  expect(caught).toBeGreaterThan(300);
});

test("the line never takes Pim through a solid under the beams of the city", () => {
  const beams = city.holds.filter(({ mover, float, along }) => mover === undefined && float === undefined && along === undefined);
  const { through, caught } = throws(400, (_, roll) => beams[Math.floor(roll() * beams.length)].point);
  expect(through).toEqual([]);
  expect(caught).toBeGreaterThan(300);
});
