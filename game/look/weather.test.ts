import { expect, test } from "bun:test";
import { createBot } from "../movement/bot";
import { STEP, createPlayer, step } from "../movement/player";
import { WEATHERS, between, createForecast } from "./weather";

test("the storm is there for the leap, and it is dusk when the train brings Pim home", () => {
  const player = createPlayer();
  const bot = createBot();
  const { now, step: pass } = createForecast();
  const at = (seconds: number) => {
    while (player.time < seconds) {
      step(player, bot(player));
      pass(player, STEP);
    }
    return { from: now.from, to: now.to, blend: Math.round(now.blend * 10) / 10 };
  };
  expect(at(3)).toEqual({ from: "afternoon", to: "afternoon", blend: 1 });
  expect(at(14.4)).toEqual({ from: "afternoon", to: "storm", blend: 0.9 });
  expect(at(24).to).toBe("storm");
  expect(at(40)).toEqual({ from: "storm", to: "dusk", blend: 1 });
});

test("a kept weather stays", () => {
  const { now, keep } = createForecast();
  keep("dusk");
  expect(now).toEqual({ from: "dusk", to: "dusk", blend: 1 });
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
