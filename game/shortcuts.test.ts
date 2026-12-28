import { expect, test } from "bun:test";
import { Vector3 } from "three";
import { createPlayer, step } from "./movement/player";
import { createRecorder } from "./report";
import { shortcut, startAt } from "./shortcuts";

const idle = { move: { x: 0, y: 0 }, yaw: 0, pitch: -0.28, jump: false, hook: false };

test("the number row follows the map from Harbor on 1 to Market Street on 0", () => {
  const order = [..."1234567890"].map((digit) => shortcut("Digit" + digit)?.slug);
  expect(order).toEqual(["harbor", "weir", "station", "fan-works", "baths", "hillside-homes", "orchards", "graft-quay", "wash-steps", "market-street"]);
  expect(shortcut("Numpad1")).toBeUndefined();
});

test("Pim arrives standing still at the first view with free hands", () => {
  expect(startAt("harbor")).toEqual({ ...createPlayer(new Vector3(-14, 1.2, -428)), yaw: 0, pitch: -0.28 });
});

test("falling after a jump brings Pim back to the new place", () => {
  const player = startAt("harbor")!;
  const start = player.position.clone();
  player.position.y = -100;
  step(player, idle);
  expect(player.events).toContainEqual({ kind: "respawn" });
  expect(player.position.distanceTo(start)).toBeLessThan(0.06);
});

test("the recorder forgets steps and pictures from before a jump", () => {
  const recorder = createRecorder();
  const old = createPlayer();
  recorder.note(old, idle);
  recorder.picture(22, 10, old);
  recorder.reset();
  const player = startAt("harbor")!;
  recorder.note(player, idle);
  expect(recorder.recording()?.start.position).toEqual(player.position);
  expect(recorder.recording()?.inputs).toEqual([[1, 0, 0, 0, -0.28, false, false]]);
  expect(recorder.pace().pictures).toBe(0);
});
