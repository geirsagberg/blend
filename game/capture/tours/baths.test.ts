import { expect, test } from "bun:test";
import { Vector3 } from "three";
import { type Event, createPlayer, step } from "../../movement/player";
import { BALCONY_FLOOR, DECK, GLASS } from "../../world/places/baths";
import { baths } from "./baths";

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
