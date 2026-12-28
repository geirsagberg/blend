import { expect, test } from "bun:test";
import { BufferGeometry, DoubleSide, Float32BufferAttribute, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from "three";
import { STEP, createPlayer, step } from "../../movement/player";
import { raycast } from "../../movement/solid";
import { CLIFF_STAIR, CLIFF_WALK, FACE, HEADLAND, SEA, at, fanWorks, headland } from "./fan-works";
import { sandAt } from "../harbor/harbor";
import { WATER } from "../../world/level";
import { city } from "../../world/city";
import { bedAt } from "../../world/estuary";
import { landAt } from "../../world/land";

test("The top of the headland is solid where it is drawn", () => {
  const [x0, x1, z0, z1] = fanWorks.area;
  const down = new Vector3(0, -1, 0);
  const off: number[] = [];
  for (let x = HEADLAND.from; x < HEADLAND.to; x += HEADLAND.step) for (let row = FACE; row + 1 < HEADLAND.rows; row++) {
    const spot = headland(x, row).lerp(headland(x + HEADLAND.step, row + 1), 0.5);
    if (spot.y < SEA || Math.min(spot.x - x0, x1 - spot.x, spot.z - z0, z1 - spot.z) < 1) continue;
    off.push(raycast(spot.setY(spot.y + 12), down, 60) - 12);
  }
  off.sort((a, b) => a - b);
  expect(off[off.length - 1]).toBeLessThan(1);
  // Only a few ledges stand out over the rock.
  expect(off[Math.floor(off.length / 10)]).toBeGreaterThan(-0.8);
});

test("Pim runs from the sand up onto the mole without a vault on the way", () => {
  const player = createPlayer(new Vector3(-85.4, sandAt(-85.4, -456) + 0.1, -456));
  for (let i = 0; i < 3 / STEP; i++) {
    step(player, { move: { x: 0, y: 1 }, yaw: 0, pitch: 0, jump: false, hook: false });
    expect(player.vault === null).toBe(true);
  }
  expect(player.position.z).toBeLessThan(-477);
  expect(player.position.y).toBeCloseTo(-21.5, 1);
});

test("Pim stops when they run straight at a railing, and keeps their speed along it at a slant", () => {
  const pace = (degrees: number) => {
    const player = createPlayer(new Vector3(-95, -21.4, -500.9));
    // The gangway runs this way from the mole to the cliff.
    const along = Math.atan2(8.8, -3.5);
    for (let i = 0; i < 1.5 / STEP; i++) step(player, { move: { x: 0, y: 1 }, yaw: along - (degrees * Math.PI) / 180, pitch: 0, jump: false, hook: false });
    return Math.hypot(player.velocity.x, player.velocity.z);
  };
  expect(pace(90)).toBeLessThan(0.5);
  expect(pace(80)).toBeLessThan(2.5);
  expect(pace(20)).toBeGreaterThan(9);
});

test("Pim swings from underneath the gallery along the cliff and stays clear of the sea", () => {
  // Out over the water, and in towards the cliff.
  const [x, y, z] = CLIFF_WALK[CLIFF_WALK.length - 1];
  const player = createPlayer(at(x, y - 8, z + 38));
  const to = at(x, y, z).sub(player.position);
  let hung = 0;
  for (let i = 0; i < 3 / STEP; i++) {
    step(player, { move: { x: 0, y: 0 }, yaw: Math.atan2(-to.x, -to.z), pitch: 0.4, jump: false, hook: true });
    if (player.rope?.taut) hung++;
    expect(player.events.some(({ kind }) => kind === "respawn")).toBe(false);
  }
  expect(hung).toBeGreaterThan(1 / STEP);
});

test("Pim runs up the stair along the cliff without a vault, and it sounds like steel underfoot", () => {
  const [from, to] = [at(...CLIFF_STAIR.from), at(...CLIFF_STAIR.to)];
  const way = to.clone().sub(from);
  const player = createPlayer(from.clone().addScaledVector(way, 0.15).add(new Vector3(0, 0.1, 0)));
  const steps = new Set<string>();
  while (player.position.distanceTo(to) > 2 && player.time < 4) {
    step(player, { move: { x: 0, y: 1 }, yaw: Math.atan2(-way.x, -way.z), pitch: 0, jump: false, hook: false });
    expect(player.vault === null).toBe(true);
    for (const event of player.events) if (event.kind === "step") steps.add(event.surface);
  }
  expect(player.position.distanceTo(to)).toBeLessThan(2);
  expect([...steps]).toEqual(["steel_stair"]);
});

test("The sea reaches the rock beside the mouth", () => {
  for (let out = 48; out < 60; out += 2) for (let along = -40; along <= -28; along += 2) {
    const spot = at(along, 0, out);
    expect(bedAt(spot.x, spot.z)).toBeLessThan(WATER - 3);
  }
});

test("Every tree in the woods stands on the land that is drawn", () => {
  const floating: string[] = [];
  for (const name of ["hill-wood-0", "hill-wood-1", "hill-pine"]) for (const tree of city.spots.get(name) ?? []) {
    const { x, y, z } = new Vector3().setFromMatrixPosition(tree);
    if (y > landAt(x, z)) floating.push(`${name} ${[x, y, z].map(Math.round)}`);
  }
  expect(floating).toEqual([]);
});

test("Every tree on the headland stands on the rock that is drawn", () => {
  const { from, to, step, rows } = HEADLAND;
  const columns = Math.round((to - from) / step) + 1;
  const position: number[] = [];
  const index: number[] = [];
  for (let i = 0; i < columns; i++) for (let row = 0; row < rows; row++) {
    position.push(...headland(from + i * step, row));
    const at = i * rows + row;
    if (i + 1 < columns && row + 1 < rows) index.push(at, at + rows, at + 1, at + 1, at + rows, at + rows + 1);
  }
  const rock = new Mesh(new BufferGeometry().setAttribute("position", new Float32BufferAttribute(position, 3)).setIndex(index), new MeshBasicMaterial({ side: DoubleSide }));
  const [x0, x1, z0, z1] = fanWorks.area;
  const floating: string[] = [];
  for (const name of ["hill-pine", "hill-oak-1"]) for (const tree of city.spots.get(name) ?? []) {
    const { x, y, z } = new Vector3().setFromMatrixPosition(tree);
    if (x < x0 || x > x1 || z < z0 || z > z1) continue;
    const [top] = new Raycaster(new Vector3(x, 200, z), new Vector3(0, -1, 0)).intersectObject(rock);
    if (!top || y > top.point.y) floating.push(`${name} ${[x, y, z].map(Math.round)}`);
  }
  expect(floating).toEqual([]);
});
