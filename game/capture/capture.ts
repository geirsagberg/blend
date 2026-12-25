// Films the bot playing the game.
//   bun run capture                          the whole route to concepts/prototype.mp4
//   bun run capture --from 10 --to 20 --out clip.mp4
//   bun run capture --to 20 --out sound.wav   only the sound
//   bun run capture --still 1.2,3.5 --out folder [--yaw 0 --pitch -1] [--stand 0,40,10]
//   bun run capture --speed 2,12,18          frame times
//   bun run capture --compare leap,street --out folder   every weather side by side, one sheet per view
//   Add --weather to any of these to keep one from look/weather.ts. Without it the weather changes along the route.
import { appendFile, mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { $ } from "bun";
import { chromium } from "playwright-core";
import { serve } from "../serve";

const text = { type: "string" } as const;
const { values } = parseArgs({ options: { from: text, to: text, out: text, still: text, speed: text, compare: text, weather: text, yaw: text, pitch: text, stand: text, size: text } });
const [width, height] = (values.size ?? (values.still || values.speed || values.compare ? "1600x900" : "1920x1080")).split("x").map(Number);
const address = () => `${server.url}capture?${new URLSearchParams(values.weather && { weather: values.weather })}`;
/** Moments on the route that show what a weather has to handle. */
const VIEWS: Record<string, number> = { terrace: 0.6, leap: 14, street: 16.6, train: 21 };
const scratch = await mkdtemp(join(tmpdir(), "blend-"));
const sound = join(scratch, "sound.wav");

const video = join(scratch, "video.h264");
let still = "";
const save = (path: () => string) => async (request: Request) => {
  await Bun.write(path(), await request.arrayBuffer());
  return new Response();
};
const server = serve(0, {
  "/video": async (request) => {
    await appendFile(video, new Uint8Array(await request.arrayBuffer()));
    return new Response();
  },
  "/still": save(() => still),
  "/sound": save(() => sound),
});
const browser = await chromium.launch({ channel: "chromium", args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"] });
const page = await browser.newPage();
const seen = new Set<string>();
page.on("console", (message) => {
  const line = message.text().slice(0, 900);
  if (message.type() === "error" && !seen.has(line) && seen.size < 5) console.error(line);
  seen.add(line);
});
// A broken page would never finish, so the capture ends with it.
page.on("pageerror", (error) => {
  console.error(error);
  process.exit(1);
});

if (values.speed) {
  await page.goto(address());
  const lines = await page.evaluate(async ([at, w, h]) => (await window.ready).speed(at, w, h), [values.speed.split(",").map(Number), width, height] as const);
  console.log(lines.join("\n"));
} else if (values.compare) {
  const out = values.out ?? scratch;
  await mkdir(out, { recursive: true });
  for (const view of values.compare.split(",")) {
    still = join(out, `${view}.png`);
    await page.goto(address());
    await page.evaluate(async ([at, w, h]) => (await window.ready).compare(at, w, h), [VIEWS[view] ?? Number(view), width, height] as const);
    console.log(still);
  }
} else if (values.still) {
  const out = values.out ?? scratch;
  await mkdir(out, { recursive: true });
  const look = values.yaw || values.pitch || values.stand ? { yaw: Number(values.yaw ?? 0), pitch: Number(values.pitch ?? 0) } : undefined;
  const stand = values.stand?.split(",").map(Number);
  for (const at of values.still.split(",").map(Number)) {
    still = join(out, `${at.toFixed(2)}.png`);
    await page.goto(address());
    await page.evaluate(async (r) => (await window.ready).still(r), { at, look, stand, width, height });
  }
} else {
  const [from, to] = [Number(values.from ?? 0), Number(values.to ?? 45)];
  const out = values.out ?? join(import.meta.dir, "../../concepts/prototype.mp4");
  await page.goto(address());
  await page.evaluate(async ([a, b]) => (await window.ready).sound(a, b), [from, to] as const);
  if (out.endsWith(".wav")) await Bun.write(out, Bun.file(sound));
  else {
    await page.evaluate(async (r) => (await window.ready).film(r), { from, to, width, height });
    await $`ffmpeg -y -loglevel error -framerate 60 -f h264 -i ${video} -i ${sound} -c:v copy -bsf:v setts=ts=N/60/TB:duration=1/60/TB -c:a aac -b:a 256k -movflags +faststart -shortest ${out}`;
  }
  console.log(out);
}
await rm(scratch, { recursive: true });
await browser.close();
server.stop(true);
