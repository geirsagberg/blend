// Films the bot playing the game.
//   bun run capture                          the whole route to concepts/gameplay.mp4
//   bun run capture --from 10 --to 20 --out clip.mp4
//   bun run capture --to 20 --out sound.wav   only the sound
//   bun run capture --still 1.2,3.5 --out folder [--yaw 0 --pitch -1]
//   bun run capture --speed 2,12,18          frame times
import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { chromium } from "playwright-core";
import { serve } from "../serve";
import type { Request } from "./page";

const text = { type: "string" } as const;
const { values } = parseArgs({ options: { from: text, to: text, out: text, still: text, speed: text, yaw: text, pitch: text, size: text } });
const [width, height] = (values.size ?? (values.still || values.speed ? "1600x900" : "1920x1080")).split("x").map(Number);
const scratch = await mkdtemp(join(tmpdir(), "blend-"));
const sound = join(scratch, "sound.wav");

const encode = (args: string[]) =>
  Bun.spawn(["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgba", "-s", `${width}x${height}`, "-r", "60", "-i", "-", ...args], { stdin: "pipe", stderr: "inherit" });
let encoder: ReturnType<typeof encode>;
const server = serve(0, {
  "/frame": async (request) => {
    if (encoder.exitCode) process.exit(1); // ffmpeg has said why
    encoder.stdin.write(await request.arrayBuffer());
    await encoder.stdin.flush();
    return new Response();
  },
  "/sound": async (request) => {
    await Bun.write(sound, await request.arrayBuffer());
    return new Response();
  },
});
const browser = await chromium.launch({ channel: "chromium", args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"] });
const page = await browser.newPage();
const seen = new Set<string>();
page.on("console", (message) => {
  const line = message.text().slice(0, 900);
  if (message.type() === "error" && !seen.has(line) && seen.size < 5) console.error(line);
  seen.add(line);
});
page.on("pageerror", (error) => console.error(error));

/** Each run starts from a fresh page, so the game starts at the beginning. */
const film = async (request: Request, args: string[]) => {
  await page.goto(`${server.url}capture`);
  encoder = encode(args);
  await page.evaluate(async (r) => (await window.ready).picture(r), request);
  encoder.stdin.end();
  if (await encoder.exited) throw new Error("ffmpeg failed");
};

if (values.speed) {
  await page.goto(`${server.url}capture`);
  const lines = await page.evaluate(async ([at, w, h]) => (await window.ready).speed(at, w, h), [values.speed.split(",").map(Number), width, height] as const);
  console.log(lines.join("\n"));
} else if (values.still) {
  const out = values.out ?? scratch;
  await mkdir(out, { recursive: true });
  const look = values.yaw || values.pitch ? { yaw: Number(values.yaw ?? 0), pitch: Number(values.pitch ?? 0) } : undefined;
  for (const time of values.still.split(",").map(Number)) await film({ from: time, to: time + 0.001, every: 1, width, height, look }, ["-vf", "vflip", "-frames:v", "1", join(out, `${time.toFixed(2)}.png`)]);
} else {
  const [from, to] = [Number(values.from ?? 0), Number(values.to ?? 45)];
  const out = values.out ?? join(import.meta.dir, "../../concepts/gameplay.mp4");
  await page.goto(`${server.url}capture`);
  await page.evaluate(async ([a, b]) => (await window.ready).sound(a, b), [from, to] as const);
  if (out.endsWith(".wav")) await Bun.write(out, Bun.file(sound));
  else await film({ from, to, every: 1, width, height }, ["-i", sound, "-vf", "vflip", "-map", "0:v", "-map", "1:a", "-c:a", "aac", "-b:a", "256k", "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-shortest", out]);
  console.log(out);
}
await rm(scratch, { recursive: true });
await browser.close();
server.stop(true);
