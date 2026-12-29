import { expect, test } from "bun:test";
import { Vector3 } from "three";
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
    expect(steps * STEP).toBeGreaterThanOrEqual(Math.min(30, i * STEP) - 1e-6);
  }
});

test("a swing plays again exactly from a moment when the line bends around an edge, also while Pim lets out line", () => {
  const player = createPlayer(new Vector3(-37, 0, -119));
  player.grounded = false;
  const recorder = createRecorder();
  const input = { move: { x: 0, y: 1 }, yaw: 0, pitch: 0.3, jump: false, hook: true };
  let bends = 0;
  for (let i = 0; i < 2.5 / STEP; i++) {
    if (player.rope?.bends.length) bends ||= player.rope.bends.length;
    const keys = { ...input, crouch: i > 1.5 / STEP };
    if (bends) recorder.note(player, keys);
    step(player, keys);
  }
  const recording = JSON.parse(JSON.stringify(recorder.recording()));
  expect(recording.start.rope.bends.length).toBeGreaterThan(0);
  const again = replay(recording);
  expect(again.position).toEqual(player.position);
  expect(again.velocity).toEqual(player.velocity);
});
