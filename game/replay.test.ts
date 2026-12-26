import { expect, test } from "bun:test";
import { createBot } from "./movement/bot";
import { STEP, createPlayer, step } from "./movement/player";
import { replay } from "./replay";
import { createRecorder } from "./report";

test("the last seconds play again exactly as they were, also on the line and the train", () => {
  const bot = createBot();
  const player = createPlayer();
  const recorder = createRecorder();
  for (let i = 1; i <= 40 / STEP; i++) {
    const input = bot(player);
    recorder.note(player, input);
    step(player, input);
    if (i % 487) continue;
    let steps = 0;
    const again = replay(JSON.parse(JSON.stringify(recorder.recording())), () => steps++);
    expect(again.position).toEqual(player.position);
    expect(again.velocity).toEqual(player.velocity);
    expect(steps * STEP).toBeGreaterThanOrEqual(Math.min(10, i * STEP) - 1e-6);
  }
});
