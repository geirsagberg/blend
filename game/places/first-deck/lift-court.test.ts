import { expect, test } from "bun:test";
import { Vector3 } from "three";
import { type Leg, follow } from "../../capture/tours/legs";
import { type Input, STEP, type Player, createPlayer, step } from "../../movement/player";
import { raycast } from "../../movement/solid";
import { ladders } from "../../world/ladders";
import { DECK } from "./kit";
import { LIFTS, SHAFT } from "./lifts";
import { liftCourtTour } from "./tour";

function play(player: Player, bot: (p: Player) => Input, seconds: number) {
  const path: { at: Vector3; grounded: boolean }[] = [];
  let respawned = false;
  for (let t = 0; t < seconds; t += STEP) {
    step(player, bot(player));
    respawned ||= player.events.some(({ kind }) => kind === "respawn");
    path.push({ at: player.position.clone(), grounded: player.grounded });
  }
  return { path, respawned };
}
const to = (x: number, z: number, more: Partial<Leg> = {}): Leg => ({ look: [x, DECK + 1.7, z], until: (p) => Math.hypot(p.position.x - x, p.position.z - z) < 0.8, ...more });

test("Pim runs from the start into the Lift Court, past the house door and both landings, and back among the goods", () => {
  const p = createPlayer(new Vector3(...liftCourtTour.start));
  const { path, respawned } = play(p, liftCourtTour.createBot(), liftCourtTour.length);
  expect(respawned).toBe(false);
  for (const [x, z] of [...LIFTS.map(({ z }) => [-24.8, z]), [-17, 54.25]]) expect(Math.min(...path.map(({ at }) => Math.hypot(at.x - x, at.z - z)))).toBeLessThan(1.6);
  expect(p.position.distanceTo(new Vector3(-8.9, DECK, 40.8))).toBeLessThan(2);
});

test("Pim climbs the ladder of each lift from its landing to the platform under the wheel", () => {
  const up = ladders.filter(({ foot, land }) => foot.x < -27 && foot.x > -28 && foot.z > 40 && land.y > SHAFT.head);
  expect(up).toHaveLength(2);
  for (const { foot, land } of up) {
    const p = createPlayer(new Vector3(foot.x + 0.8, DECK, foot.z));
    play(p, follow([{ look: [foot.x - 1, DECK + 1.7, foot.z], jump: true, until: ({ climb }) => !!climb }, { look: [foot.x - 1, 60, foot.z], until: ({ grounded, position }) => grounded && position.y > SHAFT.head }, { look: [land.x - 2, 56, land.z], run: false, until: () => false }], Math.PI / 2, 0), 9);
    expect(p.grounded).toBe(true);
    expect(p.position.y).toBeCloseTo(land.y, 1);
  }
});

test("Pim climbs onto the roof of a booth from the walk beside it", () => {
  const p = createPlayer(new Vector3(-23, DECK, 40.6));
  const { path } = play(p, follow([to(-24.6, 40.6), to(-26.2, 40.6, { jump: true, until: ({ grounded, position }) => grounded && position.y > 42 }), to(-26.2, 40.6, { run: false, until: () => false })], Math.PI / 2, 0), 4);
  expect(Math.max(...path.filter(({ grounded }) => grounded).map(({ at }) => at.y))).toBeGreaterThan(42.2);
});

test("A coil of rope is solid where its ring lies, and leaves the walk bare in its middle and outside it", () => {
  const down = (out: number) => [0, 1, 2, 3].map((i) => raycast(new Vector3(-6.35 + out * Math.cos(i * 1.6), DECK + 1.14, 38.75 + out * Math.sin(i * 1.6)), new Vector3(0, -1, 0), 2));
  for (const drop of down(0.4)) expect(drop).toBeCloseTo(0.79, 2);
  for (const out of [0, 0.25, 0.6]) for (const drop of down(out)) expect(drop).toBeCloseTo(1, 2);
});
