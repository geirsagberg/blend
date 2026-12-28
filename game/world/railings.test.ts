import { expect, test } from "bun:test";
import { Vector3 } from "three";
import { type Input, STEP, createPlayer, step } from "../movement/player";
import { alongTrack } from "./level";
import { matrixAt } from "./place";

const still: Input = { move: { x: 0, y: 0 }, yaw: 0, pitch: 0, jump: false, hook: false };
/** Runs from a spot toward another until the feet are past it, or for two seconds. Says how far past they got, and what happened. */
function cross(from: Vector3, rail: Vector3, jump: boolean) {
  const way = rail.clone().sub(from).setY(0).normalize();
  const input = { ...still, move: { x: 0, y: 1 }, yaw: Math.atan2(-way.x, -way.z) };
  const p = createPlayer(from.clone());
  const past = () => p.position.clone().sub(rail).dot(way);
  const events: string[] = [];
  for (let t = 0; t < 2 && past() < 0.5; t += STEP) {
    step(p, { ...input, jump: jump && past() > -1.2 });
    events.push(...p.events.map(({ kind }) => kind));
  }
  return { past: past(), events };
}

const track = alongTrack(180, new Vector3()), next = alongTrack(186, new Vector3());
const right = next.clone().sub(track).setY(0).normalize().cross(new Vector3(0, 1, 0));
const beside = (out: number) => track.clone().lerp(next, 0.5).addScaledVector(right, out).add(new Vector3(0, 0.05, 0));
/** On the roof of the bridge, in the frame of the ship. */
const aboard = (z: number) => new Vector3(-20.7, 0.45, z).applyMatrix4(matrixAt({ x: -31.3, y: 0, z: -479.8, turn: -0.3805 }));
const rails: [name: string, from: Vector3, rail: Vector3][] = [
  ["the terrace on the left", new Vector3(-6, 40, 1), new Vector3(-8.8, 40, 1)],
  ["the terrace on the right", new Vector3(6, 40, 20), new Vector3(8.8, 40, 20)],
  ["the railway", beside(0.2), beside(2.15)],
  ["the bridge of the ship", aboard(0), aboard(3.7)],
];
for (const [name, from, rail] of rails) {
  test(`the railing along ${name} stops Pim, and the jump key vaults it`, () => {
    expect(cross(from, rail, false).past).toBeLessThan(-0.2);
    const over = cross(from, rail, true);
    expect(over.events).toContain("vault");
    expect(over.past).toBeGreaterThanOrEqual(0.5);
  });
}
