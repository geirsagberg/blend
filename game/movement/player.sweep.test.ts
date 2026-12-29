import { expect, test } from "bun:test";
import { Vector3 } from "three";
import { HILL, near, solids } from "../world/solids";
import { type Input, type Player, STEP, createPlayer, step } from "./player";
import { overlap } from "./overlap";

const still: Input = { move: { x: 0, y: 0 }, yaw: 0, pitch: 0, jump: false, hook: false };
const press = (input: Partial<Input>): Input => ({ ...still, ...input });
const forward = { x: 0, y: 1 };

/** Plays until the time is up or `until` is met. */
function play(p: Player, seconds: number, input: Input, until?: (p: Player) => boolean) {
  for (let i = 0; i < seconds / STEP; i++) {
    step(p, input);
    if (until?.(p)) break;
  }
}
const airborne = (x: number, y: number, z: number, velocity = new Vector3()) => {
  const p = createPlayer();
  p.position.set(x, y, z);
  p.velocity.copy(velocity);
  p.grounded = false;
  p.sinceGround = 9;
  return p;
};

test("climbs all over the city keep the body out of whatever is taller than the ledge", () => {
  const [climbs, ways] = [[] as number[], [[0, 1], [0.6, 0.8], [-0.6, 0.8]]];
  const taller = (p: Player, ledge: number) => near(p.position.x, p.position.z, p.position.x, p.position.z, 0.3).some((index) => {
    const { center, half, turn } = solids[index];
    if (index > HILL || turn.x || turn.z || center.y + half.y < ledge + 0.1) return false;
    return [0.34, 0.92, 1.5].some((height) => overlap(solids[index], p.position.clone().setY(p.position.y + height), 0.28, new Vector3()));
  });
  for (let index = 0; index < HILL; index += 12) {
    const { center, half, turn } = solids[index];
    if (half.x < 0.5 || half.y < 0.1 || turn.x || turn.z) continue;
    for (const [across, ahead] of ways) {
      const heading = new Vector3(across, 0, ahead).applyQuaternion(turn);
      const start = new Vector3(half.x - 0.6, half.y - 2.4, -half.z - 0.45).applyQuaternion(turn).add(center);
      const p = airborne(start.x, start.y, start.z, heading.clone().multiplyScalar(3).setY(3));
      const input = press({ move: forward, yaw: Math.atan2(-heading.x, -heading.z) });
      if (taller(p, start.y)) continue;
      step(p, input);
      if (!p.vault || p.vault.rise < 1.45) continue;
      const ledge = p.vault.from.y + p.vault.rise;
      climbs.push(index);
      play(p, 2, input, (p) => {
        if (p.vault && taller(p, ledge)) throw new Error(`a climb at ${start.toArray()} goes into a solid`);
        return !p.vault;
      });
    }
  }
  expect(climbs.length).toBeGreaterThan(200);
});
