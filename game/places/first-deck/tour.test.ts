import { expect, test } from "bun:test";
import { Vector3 } from "three";
import { type Leg, follow } from "../../capture/tours/legs";
import { type Event, STEP, type Player, createPlayer, step } from "../../movement/player";
import { GROUND } from "../../world/level";
import { GIRDER, WALKWAY } from "./court";
import { CROWN, DECK } from "./kit";
import { GALLERY } from "./lane";
import { RINGS, WELL } from "./middle";
import { CHANDELIER } from "./mirrors";
import { BATTENS, EDGE, GRIDIRON, ORCHESTRA, STAGE } from "./theater";
import { firstDeckTour, theaterTour, upTheTower } from "./tour";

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

/** The beams over the stage hang close together, so each one is told by its height and depth. `row` is a row of the seating, counted from the crown. */
const row = (n: number): Spot => [0, CROWN - (n * (CROWN - ORCHESTRA)) / 14, -59.5 - n];
const over: [name: string, from: Spot, yaw: number, pitch: number, y: number, z: number][] = [
  ["the truss of the house curtain from the seating", row(8), 0, 0.5, 52.7, -83.43],
  ["the inland end of the gridiron from the seating, looking up steeply", row(8), 0, 1.1, GRIDIRON - 0.12, -83.2],
  ["the seaward end of the gridiron from the stage", [0, STAGE, -100], 0, 0.6, GRIDIRON - 2, -102],
  ["the inland batten from the stage, looking back", [0, STAGE, -88], Math.PI, 0.9, BATTENS[0].y, BATTENS[0].z],
  ["the pipe under the first drop from the stage", [0, STAGE, -83], 0, 0.6, BATTENS[1].y, BATTENS[1].z],
  ["the pipe under the second drop from the stage", [0, STAGE, -90], 0, 0.8, BATTENS[2].y, BATTENS[2].z],
  ["the seaward batten from the stage", [0, STAGE, -93], 0, 0.6, BATTENS[3].y, BATTENS[3].z],
];
for (const [name, from, yaw, pitch, y, z] of over) {
  test(`Pom catches ${name}`, () => {
    const p = createPlayer(new Vector3(...from)), input = { move: { x: 0, y: 0 }, yaw, pitch, jump: false, hook: false };
    for (let t = 0; t < 0.1; t += STEP) step(p, input);
    expect(p.grounded).toBe(true);
    for (let t = 0; t < 0.3 && !p.rope; t += STEP) step(p, { ...input, hook: true });
    expect(p.rope?.point.y).toBeCloseTo(y, 1);
    expect(p.rope?.point.z).toBeCloseTo(z, 1);
  });
}

test("Pom catches the side of the gridiron from the stage", () => {
  const p = createPlayer(new Vector3(2, STAGE, -93)), input = { move: { x: 0, y: 0 }, yaw: -Math.PI / 2, pitch: 1, jump: false, hook: false };
  for (let t = 0; t < 0.1; t += STEP) step(p, input);
  for (let t = 0; t < 0.3 && !p.rope; t += STEP) step(p, { ...input, hook: true });
  expect(p.rope?.point.x).toBeCloseTo(11, 1);
  expect(p.rope?.point.y).toBeCloseTo(GRIDIRON - 2, 1);
});

test("Pim runs down the seating and up onto the stage, swings from a batten out over the edge, and swings on from the main", () => {
  const p = createPlayer(new Vector3(...theaterTour.start));
  const { events, path, respawned } = play(p, theaterTour.createBot(), theaterTour.length);
  expect(respawned).toBe(false);
  expect(path.some(({ at, grounded }) => grounded && Math.abs(at.y - STAGE) < 0.05)).toBe(true);
  expect(events.flatMap((e) => (e.kind === "hook" ? [Math.round(e.point.z)] : []))).toEqual([BATTENS[1].z, -131]);
  expect(path.find(({ at }) => at.z < EDGE)!.at.y).toBeGreaterThan(STAGE);
});

test("Pim climbs the ladder on the leg of the fly tower and stands on the catwalk over the gridiron", () => {
  const p = createPlayer(new Vector3(-11, STAGE, -81.6));
  const input = { move: { x: 0, y: 1 }, yaw: 0, pitch: 0.3, jump: false, hook: false };
  let t = 0;
  for (; t < 14 && !(p.grounded && p.position.y > GRIDIRON); t += STEP) step(p, { ...input, jump: t > 0.1 && t < 0.3 });
  for (let still = 0; still < 1; still += STEP) step(p, { ...input, move: { x: 0, y: 0 } });
  expect(p.grounded).toBe(true);
  expect(p.position.y).toBeCloseTo(GRIDIRON + 0.17, 1);
  expect(p.position.x).toBeCloseTo(-11, 0);
  expect(p.position.z).toBeLessThan(-83.25);
  expect(p.position.z).toBeGreaterThan(-93.6);
});
