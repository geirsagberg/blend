import { expect, test } from "bun:test";
import { Vector3 } from "three";
import { ladders, type Ladder } from "../world/ladders";
import { raycast } from "./solid";
import { type Input, type Player, STEP, createPlayer, step } from "./player";

const input = (y = 0, jump = false, yaw = 0, x = 0): Input => ({ move: { x, y }, yaw, pitch: 0, jump, hook: false });
function run(p: Player, seconds: number, of: Input, until?: () => boolean) {
  for (let i = 0; i < seconds / STEP && !until?.(); i++) step(p, of);
}

/** How high the lowest rung is above whatever is below it. */
const clearance = ({ foot, out }: Ladder) => raycast(foot.clone().addScaledVector(out, 0.6), new Vector3(0, -1, 0), 30);

/** Starts in front of a ladder, jumps, and keeps pushing. Says whether Pim ends up on the landing. */
function climbs({ foot, out, land }: Ladder) {
  const yaw = Math.atan2(out.x, out.z);
  const p = createPlayer(foot.clone().addScaledVector(out, 0.6).setY(foot.y - 0.2));
  // Down to the floor under the ladder.
  run(p, 1, input(0, false, yaw));
  // Something low in the way takes a jump of its own to get onto.
  for (let tries = 0; tries < 2 && !p.climb; tries++) {
    run(p, STEP, input(1, true, yaw));
    run(p, 1, input(1, false, yaw), () => !!p.climb);
  }
  if (!p.climb) return false;
  run(p, (land.y - p.position.y) / 3 + 2, input(1, false, yaw), () => !p.climb);
  run(p, 0.3, input(0, false, yaw));
  return p.grounded && p.position.distanceTo(land) < 0.6;
}

test("Every ladder within a jump of a floor takes Pim to its landing", () => {
  const near = ladders.filter((l) => clearance(l) < 4);
  const stuck = near.filter((l) => !climbs(l)).map((l) => `${l.foot.toArray().map((n) => n.toFixed(1))} lean ${l.lean}`);
  expect(stuck).toEqual([]);
  // These hang higher than that over the road beside their houses.
  expect(ladders.length - near.length).toBeLessThanOrEqual(3);
});
