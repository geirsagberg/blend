import { expect, test } from "bun:test";
import { Vector3 } from "three";
import { type Event, STEP, createPlayer, step } from "../../movement/player";
import { length, path } from "./weir";
import { weirTour } from "./tour";

test("Pim swings through the weir arch, vaults onto the rock ledge and runs out to the lookout", () => {
  const p = createPlayer(new Vector3(...weirTour.start));
  const bot = weirTour.createBot();
  const events: Event[] = [];
  for (let i = 0; i < weirTour.length / STEP; i++) {
    step(p, bot(p));
    events.push(...p.events);
  }
  expect(events.filter(e => e.kind !== "step" && e.kind !== "curb").map(e => e.kind)).toEqual(["hook", "taut", "release", "land", "vault", "land", "jump", "land"]);
  expect(p.grounded).toBe(true);
  expect(p.position.distanceTo(path(length - 3))).toBeLessThan(3);
});

function run(from: number, end: number, side = 0, up = 0) {
  const p = createPlayer(path(from, side, up));
  const dir = Math.sign(end - from);
  let d = from;
  for (let i = 0; i < 34 / STEP && dir * (end - d) > 0.5; i++) {
    const to = (at: number) => path(at, side, up).sub(p.position).setY(0);
    while (dir * (end - d) > 0.1 && to(d + dir * 0.1).lengthSq() < to(d).lengthSq()) d += dir * 0.1;
    const target = to(d + dir * Math.min(3, Math.abs(end - d)));
    step(p, { yaw: Math.atan2(-target.x, -target.z), pitch: 0, jump: false, hook: false, move: { x: 0, y: 1 } });
    expect(p.events.some(e => e.kind === "respawn")).toBe(false);
  }
  expect(p.position.distanceTo(path(end, side, up))).toBeLessThan(1);
  return p;
}

test("Pim can run up from the quay and back down from the far end of the basin", () => {
  run(0, length - 3);
  run(length - 3, 0);
});

test("the top tube carries Pim around the bend under the arch", () => {
  expect(run(91, 148, -2.72, 1.1).surface).toBe("steel");
});
