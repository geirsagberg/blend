import { expect, test } from "bun:test";
import { Vector3 } from "three";
import { type Event, createPlayer, step } from "../../movement/player";
import { BALCONY_FLOOR, DECK, GLASS, POOL } from "./baths";
import { STREET } from "../../world/level";
import { baths } from "./tour";

const still = { move: { x: 0, y: 0 }, yaw: 0, pitch: 0, jump: false, hook: false };
/** Where Pim comes to rest after a short drop from just above a spot. */
function dropAt(x: number, y: number, z: number) {
  const p = createPlayer(new Vector3(x, y + 1, z));
  p.grounded = false;
  while (p.time < 1.5) step(p, still);
  return p;
}

const [X0, X1, Z0, Z1] = POOL;
const along = (from: number, to: number) => Array.from({ length: 12 }, (_, i) => from + ((to - from) * i) / 11);
test.each([
  ["west", along(Z0, Z1 - 0.6).map((z) => [X0 - 0.7, z])],
  ["east", along(Z0, Z1 - 3.5).map((z) => [X1 + 0.65, z])],
  ["south", along(X0, X1 - 0.8).map((x) => [x, Z1 - 0.6])],
  ["north", along(X0, X1).map((x) => [x, Z0 + 0.6])],
])("Pim can stand all along the %s side of the pool", (_, spots) => {
  for (const [x, z] of spots) {
    const p = dropAt(x, DECK, z);
    expect(p.grounded).toBe(true);
    expect(Math.abs(p.position.y - DECK)).toBeLessThan(0.1);
  }
});

test("Pim stands on top of the roofs and awnings of the baths", () => {
  // A roof on each side of the pool, a gable and an awning down the street, each with the height it is drawn at.
  for (const [x, y, z] of [[80, 12.7, -260], [116, 13.8, -262], [87, 15.45, -309.4], [93, 3.4, -311.4]]) {
    const p = dropAt(x, STREET + y, z);
    expect(p.grounded).toBe(true);
    expect(Math.abs(p.position.y - STREET - y)).toBeLessThan(0.3);
  }
});

test("Pim runs in from the lower city, swings under the glass, reaches the balcony and ends beside the pool without a respawn", () => {
  const p = createPlayer(new Vector3(...baths.start));
  const bot = baths.createBot();
  const events: Event[] = [];
  let balcony = false;
  while (p.time < baths.length) {
    step(p, bot(p));
    events.push(...p.events);
    balcony ||= p.grounded && Math.abs(p.position.y - BALCONY_FLOOR) < 0.1 && p.position.x > 110;
  }
  expect(events.some((e) => e.kind === "respawn")).toBe(false);
  const underGlass = events.filter((e) => e.kind === "hook" && e.point.y < GLASS && e.point.y > GLASS - 1);
  expect(underGlass).toHaveLength(2);
  expect(balcony).toBe(true);
  expect(p.grounded).toBe(true);
  expect(Math.abs(p.position.y - DECK)).toBeLessThan(0.4);
});

test("Pim can run up to the drying court from either lane", () => {
  for (const [x, z, yaw] of [[61, -272, Math.PI], [50.8, -251, -Math.PI / 2]]) {
    const p = createPlayer(new Vector3(x, -24, z));
    while (p.time < 1.1) step(p, { ...still, move: { x: 0, y: 1 }, yaw });
    expect(p.position.y).toBeCloseTo(STREET);
    expect(p.grounded).toBe(true);
  }
});
