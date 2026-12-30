import { expect, test } from "bun:test";
import { Vector3 } from "three";
import { createBot } from "./movement/bot";
import { STEP, createPlayer, step } from "./movement/player";
import { replay } from "./replay";
import old from "./replay.old.json";
import { type Recording, createRecorder } from "./report";
import { FIRST_CAR } from "./world/solids";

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
  const player = createPlayer(new Vector3(46, 8, -17));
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
  const older = replay(renumbered(recording));
  expect(older.position).toEqual(player.position);
  expect(older.velocity).toEqual(player.velocity);
  delete recording.solids;
  expect(() => replay(recording)).toThrow("bent line");
});

/** The recording as a version with eight solids fewer would have made it. */
function renumbered({ start, solids, inputs }: Recording): Recording {
  const { car, rope } = start, less = (index: number) => (index < 0 ? index : index - 8);
  return {
    start: { ...start, car: less(car), rope: rope && { ...rope, held: rope.held.map(less), bends: rope.bends.map((bend) => ({ ...bend, box: less(bend.box) })) } },
    solids: Object.fromEntries(Object.entries(solids!).map(([index, box]) => [less(+index), box])),
    inputs,
  };
}

/** Recorded on the train while the city has the solids it has now. */
function onTheTrain() {
  const bot = createBot();
  const player = createPlayer();
  const recorder = createRecorder();
  while (player.time < 28) step(player, bot(player));
  expect(player.car).toBeGreaterThanOrEqual(FIRST_CAR);
  while (player.time < 30) {
    const input = bot(player);
    recorder.note(player, input);
    step(player, input);
  }
  return { player, recording: JSON.parse(JSON.stringify(recorder.recording())) as Recording };
}

test("a ride on the train plays again exactly after the solids of the city have got other numbers", () => {
  const { player, recording } = onTheTrain();
  const again = replay(renumbered(recording));
  expect(again.position).toEqual(player.position);
  expect(again.velocity).toEqual(player.velocity);
});

test("a recording that points at a solid the city no longer has does not play", () => {
  const { recording } = onTheTrain();
  recording.solids![recording.start.car][0] += 0.1;
  expect(() => replay(recording)).toThrow("no longer there");
});

// `replay.old.json` was recorded at commit a299f2f, before recordings described their solids and before the mirrors turned.
for (const [name, { recording, position, velocity }] of Object.entries(old))
  test(`a recording from before solids were described, which starts ${name}, still plays exactly`, () => {
    const again = replay(recording as unknown as Recording);
    expect(again.position.toArray()).toEqual(position as [number, number, number]);
    expect(again.velocity.toArray()).toEqual(velocity as [number, number, number]);
  });
