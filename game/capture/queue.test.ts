import { afterEach, beforeEach, expect, test } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { BUSY, type Mode, type Room, queue, take } from "./queue";

/** `lockf` is a macOS tool, so the tests of older callers run only where it is. */
const withLockf = test.skipIf(!Bun.which("lockf"));

let folder: string;
let lock: string;
let release: (() => unknown)[];
beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), "queue-"));
  lock = join(folder, "capture.lock");
  release = [];
});
afterEach(async () => {
  for (const one of release) await one();
  await rm(folder, { recursive: true });
});

const until = async (holds: () => boolean | Promise<boolean>) => {
  while (!(await holds())) await Bun.sleep(20);
};
/** Long enough for a capture that could start to have started. */
const aWhile = () => Bun.sleep(250);

const GB = 2 ** 30;
/** A machine of 16 GB with room for two captures of pictures at once, and a card nothing else uses. */
let busy: number;
let free: number;
beforeEach(() => {
  busy = 0;
  free = 15 * GB;
});
const room: Room = { memory: async () => ({ free, total: 16 * GB }), card: async () => busy };

/** A capture in this process, which has asked for its turn when this returns. */
async function ask(mode: Mode) {
  const before = (await queue(lock)).length;
  const capture = { drawing: false, done: async () => {} };
  void take(mode, { lock, poll: 20, idle: true, room }).then((done) => {
    capture.drawing = true;
    capture.done = done;
    release.push(done);
  });
  await until(async () => (await queue(lock)).length > before);
  return capture;
}

/** A capture in a process of its own, wrapped in `lockf` as older briefs say. It draws until told to stop. */
async function askWrapped(mode: Mode) {
  const before = (await queue(lock)).length;
  const script = `import { take } from ${JSON.stringify(join(import.meta.dir, "queue.ts"))};
    const done = await take(${JSON.stringify(mode)}, { lock: ${JSON.stringify(lock)}, poll: 20 });
    console.log("drawing");
    for await (const _ of Bun.stdin.stream()) break;
    await done();`;
  const child = Bun.spawn(["lockf", "-k", lock, process.execPath, "-e", script], { stdin: "pipe", stdout: "pipe", stderr: "inherit" });
  const capture = { drawing: false, done: async () => void (child.stdin.end(), await child.exited) };
  void child.stdout.getReader().read().then(({ done }) => (capture.drawing = !done));
  release.push(capture.done);
  await until(async () => (await queue(lock)).length > before);
  return capture;
}

test("two picture captures overlap", async () => {
  const first = await ask("pictures");
  const second = await ask("pictures");
  await until(() => first.drawing && second.drawing);
});

test("a picture capture waits while the memory can't hold another", async () => {
  const first = await ask("pictures");
  const second = await ask("pictures");
  const third = await ask("pictures");
  await until(() => first.drawing && second.drawing);
  await aWhile();
  expect(third.drawing).toBe(false);
  await second.done();
  await until(() => third.drawing);
});

test("a timing capture waits for pictures, runs alone and is not overtaken by later pictures", async () => {
  const pictures = await ask("pictures");
  const timing = await ask("timing");
  const later = await ask("pictures");
  await until(() => pictures.drawing);
  await aWhile();
  expect([timing.drawing, later.drawing]).toEqual([false, false]);
  await pictures.done();
  await until(() => timing.drawing);
  await aWhile();
  expect(later.drawing).toBe(false);
  await timing.done();
  await until(() => later.drawing);
});

withLockf("a capture wrapped in lockf does not deadlock, and runs alone", async () => {
  const wrapped = await askWrapped("pictures");
  await until(() => wrapped.drawing);
  const later = await ask("pictures");
  await aWhile();
  expect(later.drawing).toBe(false);
  await wrapped.done();
  await until(() => later.drawing);
});

withLockf("a capture wrapped in lockf waits for pictures, and later pictures wait for it", async () => {
  const pictures = await ask("pictures");
  await until(() => pictures.drawing);
  const wrapped = await askWrapped("timing");
  const later = await ask("pictures");
  await aWhile();
  expect([wrapped.drawing, later.drawing]).toEqual([false, false]);
  await pictures.done();
  await until(() => wrapped.drawing);
  await aWhile();
  expect(later.drawing).toBe(false);
  await wrapped.done();
  await until(() => later.drawing);
});

test("a capture that died gives up its turn", async () => {
  const script = `import { take } from ${JSON.stringify(join(import.meta.dir, "queue.ts"))};
    await take("timing", { lock: ${JSON.stringify(lock)}, poll: 20 });
    console.log("drawing");
    await Bun.sleep(60_000);`;
  const child = Bun.spawn([process.execPath, "-e", script], { stdout: "pipe", stderr: "inherit" });
  await child.stdout.getReader().read();
  child.kill("SIGKILL");
  await child.exited;
  const next = await ask("timing");
  await until(() => next.drawing);
});

test("more picture captures overlap where the memory holds them", async () => {
  free = 40 * GB;
  const captures = [await ask("pictures"), await ask("pictures"), await ask("pictures"), await ask("pictures")];
  await until(() => captures.every(({ drawing }) => drawing));
});

test("a timing capture waits while something else keeps the card busy", async () => {
  busy = BUSY + 30;
  const timing = await ask("timing");
  await aWhile();
  expect(timing.drawing).toBe(false);
  busy = 0;
  await until(() => timing.drawing);
});
