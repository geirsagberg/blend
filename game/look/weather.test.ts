import { expect, test } from "bun:test";
import { createBot } from "../movement/bot";
import { createPlayer, step } from "../movement/player";
import { createSky, forecast, press } from "../movement/forecast";
import { moodAt } from "./mood";
import { WEATHERS, between } from "./weather";

test("the storm is there for the leap, and it is dusk when the train brings Pim home", () => {
  const player = createPlayer();
  const bot = createBot();
  const at = (seconds: number) => {
    while (player.time < seconds) step(player, bot(player));
    const now = forecast(player.sky);
    return { ...now, blend: Math.round(now.blend * 10) / 10 };
  };
  expect(at(3)).toEqual({ from: "afternoon", to: "afternoon", blend: 1 });
  expect(at(14.4)).toEqual({ from: "afternoon", to: "storm", blend: 0.9 });
  expect(at(24).to).toBe("storm");
  expect(at(40)).toEqual({ from: "storm", to: "dusk", blend: 1 });
});

test("the mood of a street comes on without a jump on the way down", () => {
  const at = (y: number) => Object.values(moodAt({ x: -7, y, z: -339 })).flat();
  expect(at(40)).toEqual(at(40).map(() => 1));
  expect(at(-22)).not.toEqual(at(40));
  for (let y = 40; y > -22; y -= 0.1) {
    const below = at(y - 0.1);
    at(y).forEach((value, i) => expect(Math.abs(value - below[i])).toBeLessThan(0.04));
  }
});

test("a kept weather stays", () => {
  const sky = createSky();
  press(sky, "dusk");
  expect(forecast(sky)).toEqual({ from: "dusk", to: "dusk", blend: 1 });
});

test("the sun only moves while no light comes from it, so that shadows never race across the ground", () => {
  const { ebb, storm } = WEATHERS;
  let last = between(ebb, storm, 0).sun;
  for (let t = 0; t <= 1; t += 0.001) {
    const { sun } = between(ebb, storm, t);
    if (sun.around !== last.around || sun.up !== last.up) expect(sun.power + last.power).toBeLessThan(0.001);
    last = sun;
  }
  expect(last.up).toBe(storm.sun.up);
});
