import { expect, test } from "bun:test";
import { type Event, STEP, createPlayer, step } from "../../movement/player";
import { marketStreet } from "./market-street";

test("Pim can vault from the service walk into the market street and swing under the railway into the light", () => {
  const p = createPlayer();
  p.position.set(...marketStreet.start);
  const bot = marketStreet.createBot();
  const events: Event[] = [];
  for (let t = 0; t < marketStreet.length; t += STEP) {
    step(p, bot(p));
    events.push(...p.events);
  }
  const kinds = events.map((e) => e.kind);
  expect(kinds).not.toContain("respawn");
  expect(kinds).toContain("vault");
  expect(kinds.filter((kind) => kind === "hook")).toHaveLength(1);
  expect(p.grounded).toBe(true);
  expect(p.position.z).toBeGreaterThan(-125);
});
