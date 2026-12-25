import { expect, test } from "bun:test";
import { createBot } from "../movement/bot";
import { STEP, createPlayer, step } from "../movement/player";
import { createForecast } from "./weather";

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
  expect(at(14)).toEqual({ from: "afternoon", to: "storm", blend: 1 });
  expect(at(22).to).toBe("storm");
  expect(at(38)).toEqual({ from: "storm", to: "dusk", blend: 1 });
});

test("a kept weather stays", () => {
  const { now, keep } = createForecast();
  keep("dusk");
  expect(now).toEqual({ from: "dusk", to: "dusk", blend: 1 });
});
