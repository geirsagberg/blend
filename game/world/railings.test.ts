import { expect, test } from "bun:test";
import { Vector3 } from "three";
import { type Input, STEP, createPlayer, step } from "../movement/player";
import { city } from "./city";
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
  ["the mirror court on the left", new Vector3(-10, 40, -34), new Vector3(-12.85, 40, -34)],
  ["the mirror court on the right", new Vector3(10, 40, -26), new Vector3(12.85, 40, -26)],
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

/** On the footbridge of the station, in the frame of its model: x, up and n. */
const bridge = city.spots.get("station-footbridge")![0];
const onBridge = (x: number, y: number, n: number) => new Vector3(x, y, -n).applyMatrix4(bridge);
const [FLOOR, LANDING, DECK] = [0.95, 4.65, 5.95];

test("Pim runs over the footbridge of the station, up the stairs, across the landing and the deck, and down again", () => {
  const way = [[-6.1, 7, FLOOR], [-6.1, 12.8, LANDING], [-2.4, 12.8, DECK], [7.45, 12.8, DECK], [7.45, 18.4, FLOOR]].map(([x, n, y]) => onBridge(x, y, n));
  const p = createPlayer(way[0].clone().add(new Vector3(0, 0.05, 0)));
  for (const goal of way.slice(1)) {
    for (let t = 0; t < 4 && Math.hypot(goal.x - p.position.x, goal.z - p.position.z) > 0.4; t += STEP)
      step(p, { ...still, move: { x: 0, y: 0.6 }, yaw: Math.atan2(p.position.x - goal.x, p.position.z - goal.z) });
    expect(p.position.distanceTo(goal)).toBeLessThan(0.8);
  }
});

test("the railings of the footbridge hold Pim on the stairs, the landing and the deck, and keep them out from the side", () => {
  const middle = (FLOOR + LANDING) / 2;
  for (const [from, rail] of [
    [[-6.1, middle, 10], [-6.85, middle, 10]], [[-6.1, middle, 10], [-5.35, middle, 10]],
    [[-6.1, LANDING, 12.8], [-6.85, LANDING, 12.8]], [[-5.7, LANDING, 12.6], [-5.7, LANDING, 13.6]],
    [[-3.5, 5.3, 12.8], [-3.5, 5.3, 12]], [[-3.5, 5.3, 12.8], [-3.5, 5.3, 13.6]],
    [[2, DECK, 12.8], [2, DECK, 12]], [[2, DECK, 12.8], [2, DECK, 13.6]], [[7.4, DECK, 12.8], [8.2, DECK, 12.8]],
    [[7.45, 3.45, 16.1], [6.7, 3.45, 16.1]], [[7.45, 3.45, 16.1], [8.2, 3.45, 16.1]],
    // From the platform, into the side of the stairs and into the posts.
    [[-8, FLOOR, 9.2], [-6.85, FLOOR, 9.2]], [[-6.7, FLOOR, 15], [-6.7, FLOOR, 13.5]], [[-4.9, FLOOR, 15], [-4.9, FLOOR, 13.5]],
  ]) {
    const [a, b] = [from, rail].map(([x, y, n]) => onBridge(x, y, n));
    expect(cross(a.add(new Vector3(0, 0.05, 0)), b, false).past, `${from}`).toBeLessThan(-0.1);
  }
});
