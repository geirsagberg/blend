import { expect, test } from "bun:test";
import { Vector3 } from "three";
import { type Leg, follow } from "../../capture/tours/legs";
import { type Event, STEP, type Player, createPlayer, step } from "../../movement/player";
import { GROUND } from "../../world/level";
import { GIRDER, WALKWAY } from "./court";
import { DECK } from "./kit";
import { GALLERY } from "./lane";
import { RINGS, WELL } from "./middle";
import { CHANDELIER } from "./mirrors";
import { firstDeckTour, upTheTower } from "./tour";

type Spot = [number, number, number];
function play(player: Player, bot: ReturnType<typeof follow>, seconds: number) {
  const events: (Event & { at: Vector3 })[] = [], path: { at: Vector3; grounded: boolean }[] = [];
  for (let t = 0; t < seconds; t += STEP) {
    step(player, bot(player));
    events.push(...player.events.map((e) => ({ ...e, at: player.position.clone() })));
    path.push({ at: player.position.clone(), grounded: player.grounded });
  }
  return { events, path, respawned: events.some(({ kind }) => kind === "respawn") };
}
const walk = (from: Spot, spots: Spot[], seconds: number) => {
  const p = createPlayer(new Vector3(...from));
  const legs = spots.map((spot): Leg => ({ look: [spot[0], spot[1] + 1.6, spot[2]], until: ({ position }) => Math.hypot(position.x - spot[0], position.z - spot[2]) < 0.8 }));
  return { p, ...play(p, follow([...legs, { look: spots.at(-1)!, run: false, until: () => false }], Math.atan2(from[0] - spots[0][0], from[2] - spots[0][2]), 0), seconds) };
};

test("Pim runs through the lane and up the keepers' tower, drops through the middle of the chandelier, and swings from the two lower ring beams down to the street", () => {
  const p = createPlayer(new Vector3(...firstDeckTour.start));
  const { events, path, respawned } = play(p, firstDeckTour.createBot(), firstDeckTour.length);
  expect(respawned).toBe(false);
  expect(path.some(({ at, grounded }) => grounded && Math.abs(at.y - WALKWAY) < 0.05 && Math.abs(at.x + GIRDER.x) < 0.6)).toBe(true);
  const through = path[path.findLastIndex(({ at }) => at.y > CHANDELIER.y)].at;
  expect(Math.hypot(through.x - WELL.x, through.z - WELL.z)).toBeLessThan(CHANDELIER.inner);
  const hooks = events.flatMap((e) => (e.kind === "hook" ? [e.point.y] : []));
  expect(hooks.map((y) => RINGS.findIndex((ring) => Math.abs(ring - y) < 0.5))).toEqual([1, 2]);
  expect(p.grounded).toBe(true);
  expect(p.position.y).toBeCloseTo(GROUND + 0.16, 1);
  expect(Math.hypot(p.position.x - WELL.x, p.position.z - WELL.z)).toBeLessThan(WELL.r);
});

test("Pim who drops through the chandelier and catches nothing lands on the square in the street", () => {
  const p = createPlayer(new Vector3(WELL.x, WALKWAY, WELL.z));
  const { respawned } = play(p, follow([{ look: [0, 0, -30], run: false, until: () => false }], 0, 0), 4);
  expect(respawned).toBe(false);
  expect(p.position.y).toBeCloseTo(GROUND + 0.16, 1);
});

const catches: [name: string, from: Spot, hook: Spot][] = [
  ["the inland arch", [0, DECK, 4], [0, 56.2, -8.7]],
  ["the seaward arch", [0, DECK, -36], [0, 56.2, -20.4]],
  ["the west girder's end", [-GIRDER.x, DECK, 8], [-GIRDER.x, 55.7, -6]],
  ["the east girder's end", [GIRDER.x, DECK, 8], [GIRDER.x, 55.7, -6]],
  ["the tie on the west side", [-11.4, DECK, -2.4], [-9.75, 50.1, -14]],
  ["the tie on the east side", [11.4, DECK, -2.4], [9.75, 50.1, -14]],
  ["the frame of the chandelier", [0, DECK, 2.2], [0, 51.8, -5]],
  ["the top ring beam", [0, 24, WELL.z + 1], [0, 31.7, -19.5]],
  ["the middle ring beam", [0, 13, WELL.z + 1], [0, 23.7, -19.5]],
  ["the lowest ring beam", [0, 6, WELL.z + 1], [0, 15.7, -19.5]],
];
for (const [name, from, hook] of catches) {
  test(`Pom catches ${name}`, () => {
    const p = createPlayer(new Vector3(...from)), way = new Vector3(...hook).sub(p.position);
    const input = { move: { x: 0, y: 0 }, yaw: Math.atan2(-way.x, -way.z), pitch: Math.min(1.2, Math.atan2(way.y - 1.6, Math.hypot(way.x, way.z))), jump: false, hook: true };
    step(p, { ...input, hook: false });
    for (let t = 0; t < 0.3 && !p.rope; t += STEP) step(p, input);
    expect(p.rope?.point.distanceTo(new Vector3(...hook)) ?? Infinity).toBeLessThan(7);
  });
}

test("the way from the lane to the Lift Court is open", () => {
  const { p } = walk([0, DECK, 20], [[0, DECK, 33], [-8, DECK, 42]], 5);
  expect(p.position.distanceTo(new Vector3(-8, DECK, 42))).toBeLessThan(2.5);
});

test("Pim runs up the outside stair of the workshop to its gallery", () => {
  const p = createPlayer(new Vector3(-10.2, DECK, -8.6));
  const { path } = play(p, follow([{ look: [-10.2, 46, -2.6], until: ({ position }) => position.z > -2.6 }, { look: [-8, 46, -2.6], run: false, until: () => false }], Math.PI, 0), 2);
  expect(path.some(({ at, grounded }) => grounded && Math.abs(at.y - GALLERY) < 0.05)).toBe(true);
});
