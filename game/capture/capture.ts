// Films the bot playing the game.
//   bun run capture                          the whole route to concepts/prototype.mp4
//   bun run capture --from 10 --to 20 --out clip.mp4
//   bun run capture --to 20 --out sound.wav   only the sound
//   bun run capture --still 1.2,3.5 --out folder [--yaw 0 --pitch -1] [--stand 0,40,10] [--float]
//                                            --float hangs the camera at --stand without a body or collision, as free float in the game does.
//   bun run capture --speed 2,12,18          frame times
//   bun run capture --slowest 10             the views in the whole game that take longest
//   bun run capture --missing 24             solid things that are not drawn, seen from spots this many meters apart, the widest first
//   bun run capture --profile --stand 0,40,10 --yaw 0 --pitch 0    what each pass and model costs there. With --place or --views, profile each view.
//   bun run capture --compare leap,street --out folder   every weather side by side, one sheet per view
//   bun run capture --place harbor --out folder   every view of a place, beside its painting, with its frame time. `--place all` goes through every place.
//                                            Add --untimed to leave the frame time out.
//   bun run capture --around harbor --out folder   sheets of what Pim sees at eye level, all over a place. `city` is what lies between the places.
//   bun run capture --views list.json --out sheet.jpg   any views on one sheet, three across. The file holds a list of `View`.
//   bun run capture --tour harbor --out clip.mp4  a run through a place
//   bun run capture --flight arrive --out clip.mp4  a camera that flies along a route in flights.ts, without Pim
//   bun run capture --map city.png               the city from above
//   bun run capture --queue                  what holds the capture lock, what waits for it, and the free memory
//   Add --gray to any of these for the bare model, without colors, textures or steam: bun run capture --gray --place harbor --out folder
//   Add --weather to any of these to keep one from look/weather.ts. Without it the weather changes along the route.
//   Add --quiet to a clip to leave the music out, and keep the sounds of the world.
//   Add --solo with names from SOUNDS in sound.ts to hear only those: bun run capture --solo crowd --stand=-7.8,-22,-172 --to 12 --out crowd.wav
//                                            With --stand, Pim stands still there, looking along --yaw.
//   Add --gloss with a name from look/glass.ts to try another shine on the solar sails.
// Captures take turns on the graphics card by themselves, as queue.ts says. --speed, --slowest, --profile and a timed --place run alone.
import { appendFile, mkdir, mkdtemp, rm } from "node:fs/promises";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { $ } from "bun";
import { chromium } from "playwright-core";
import { costTable } from "../look/costs";
import type { WeatherName } from "../look/weather";
import { PLACES } from "../places";
import type { View } from "../places/place";
import { serve } from "../serve";
import { card, memory, queue, take } from "./queue";
import { FLIGHTS } from "./flights";
import { TOURS } from "./tours";

const text = { type: "string" } as const;
const { values } = parseArgs({ options: { from: text, to: text, out: text, still: text, speed: text, slowest: text, compare: text, weather: text, yaw: text, pitch: text, stand: text, size: text, place: text, tour: text, flight: text, map: text, around: text, missing: text, views: text, gloss: text, solo: text, gray: { type: "boolean" }, profile: { type: "boolean" }, untimed: { type: "boolean" }, float: { type: "boolean" }, quiet: { type: "boolean" }, queue: { type: "boolean" } } });
if (values.queue) {
  const entries = await queue();
  if (!entries.length) console.log("Nothing holds the lock.");
  for (const { pid, mode, asked, started, folder } of entries) {
    const seconds = Math.round((Date.now() - (started ?? asked)) / 1000);
    const where = folder ?? (await $`lsof -a -p ${pid} -d cwd -Fn`.nothrow().text()).match(/^n(.*)$/m)?.[1] ?? "?";
    console.log(`${(mode === "lockf" ? "alone (lockf)" : mode).padEnd(14)} ${(started ? "running" : "waiting").padEnd(8)} ${`${Math.floor(seconds / 60)}m ${seconds % 60}s`.padStart(8)}  ${where}`);
  }
  const { free, total } = await memory();
  console.log(`${Math.round(free / 2 ** 30)} of ${Math.round(total / 2 ** 30)} GB free. The graphics card is ${await card()}% busy.`);
  process.exit();
}
const release = await take(values.speed || values.slowest || values.profile || (values.place && !values.untimed) ? "timing" : "pictures", { idle: true });
// A capture that hangs would hold the graphics card from everyone. Its lock goes with its process, and the queue skips a ticket whose process is gone.
setTimeout(() => {
  console.error("The capture has run for 30 minutes, so it gives up its turn.");
  process.exit(1);
}, 30 * 60_000).unref();
const [width, height] = (values.size ?? (values.still || values.speed || values.slowest || values.compare || values.place || values.around || values.views || values.profile ? "1600x900" : "1920x1080")).split("x").map(Number);
const address = () => `${server.url}capture?${new URLSearchParams({ ...(values.weather && { weather: values.weather }), ...(values.tour && { tour: values.tour }), ...(values.flight && { flight: values.flight }), ...(values.quiet && { quiet: "" }), ...(values.solo && { solo: values.solo }), ...(values.gray && { gray: "" }), ...(values.gloss && { gloss: values.gloss }) })}`;
/** Moments on the route that show what a weather has to handle. */
const VIEWS: Record<string, number> = { lane: 0.6, leap: 16.4, street: 19, train: 23.4 };
/** Under the checkout, which Defender doesn't scan, unlike the system's temp folder. */
const scratches = join(import.meta.dir, "../../media/.scratch");
await mkdir(scratches, { recursive: true });
const scratch = await mkdtemp(join(scratches, "capture-"));
const sound = join(scratch, "sound.wav");

const video = join(scratch, "video.h264");
let still = "";
const save = (path: () => string) => async (request: Request) => {
  await Bun.write(path(), await request.arrayBuffer());
  return new Response();
};
const server = await serve(0, {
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

if (values.map) {
  await page.setViewportSize({ width: 1700, height: 2000 });
  await page.goto(`${server.url}map/`);
  await page.getByText("City", { exact: true }).click();
  await page.locator("#sheet").screenshot({ path: values.map });
  console.log(values.map);
} else if (values.speed) {
  await page.goto(address());
  const lines = await page.evaluate(async ([at, w, h]) => (await window.ready).speed(at, w, h), [values.speed.split(",").map(Number), width, height] as const);
  console.log(lines.join("\n"));
} else if (values.slowest) {
  await page.goto(address());
  const { views, worst } = await page.evaluate(async ([count, w, h]) => (await window.ready).slowest(count, w, h), [Number(values.slowest), width, height] as const);
  console.log(`The slowest of ${views} views`);
  for (const { view, each } of worst) console.log(`${each.toFixed(1)} ms  --weather=${view.weather} --stand=${view.stand.map((v) => v.toFixed(1)).join()} --yaw=${view.yaw.toFixed(2)} --pitch=${view.pitch}`);
} else if (values.profile) {
  await page.goto(address());
  const place = PLACES.find(({ name }) => name === values.place);
  const spot: View = { stand: (values.stand ?? "").split(",").map(Number) as View["stand"], yaw: Number(values.yaw ?? 0), pitch: Number(values.pitch ?? 0), weather: (values.weather as WeatherName) ?? "clear" };
  const views: View[] | Record<string, View> = values.views ? await Bun.file(values.views).json() : place?.views ?? { [values.stand ?? ""]: spot };
  for (const [name, view] of Object.entries(views)) {
    const { each, live, submission, shared, single, tiny, plain, size, card, passes, heaviest } = await page.evaluate(async ([view, w, h]) => (await window.ready).profile(view, w, h), [view, width, height] as const);
    console.log(`\n${name}  ${each.toFixed(1)} ms frozen, ${live.toFixed(1)} live, ${tiny.toFixed(1)} tiny, ${submission.toFixed(1)} one triangle, ${shared.toFixed(1)} shared material, ${single.toFixed(1)} single pass, ${plain.toFixed(1)} with plain materials  ${size.join("x")}  ${card}\n${costTable(passes)}\n`);
    for (const { name, draws, triangles } of heaviest) console.log(`${(triangles / 1000).toFixed(0).padStart(6)}k triangles  ${String(draws).padStart(4)} draws  ${name}`);
  }
} else if (values.place) {
  const out = values.out ?? scratch;
  await mkdir(out, { recursive: true });
  await page.goto(address());
  for (const place of PLACES.filter(({ name }) => values.place === "all" || values.place === name)) {
    for (const [name, view] of Object.entries(place.views)) {
      const picture = join(out, values.place === "all" ? `${place.name}-${name}` : name);
      still = `${picture}.png`;
      const each = await page.evaluate(async ([place, view, w, h]) => (await window.ready).view(place, view, w, h), [place.name, name, width, height] as const);
      console.log(values.untimed ? still : `${still}  ${each.toFixed(1)} ms`);
      const painting = join(import.meta.dir, "../../concepts", view.painting ?? `places/${place.name}/${name}.webp`);
      if (!(await Bun.file(painting).exists())) continue;
      const fill = "scale=960:540:force_original_aspect_ratio=increase,crop=960:540";
      await $`ffmpeg -y -loglevel error -i ${still} -i ${painting} -filter_complex ${`[0]${fill}[a];[1]${fill}[b];[a][b]hstack`} -frames:v 1 ${`${picture}-beside.jpg`}`;
    }
  }
} else if (values.missing) {
  await page.goto(address());
  const found = await page.evaluate(async (gap) => (await window.ready).missing(gap), Number(values.missing));
  for (const { surface, size, best, rays, at, view } of found.slice(0, 80)) console.log(`${String(best).padStart(4)} ${String(rays).padStart(5)}  ${surface.padEnd(14)} ${size.map((v) => v.toFixed(1)).join(" x ").padEnd(22)} at ${at.map((v) => v.toFixed(1)).join()}  --stand=${view.stand.map((v) => v.toFixed(1)).join()} --yaw=${view.yaw.toFixed(2)}`);
} else if (values.around) {
  const out = values.out ?? scratch;
  await mkdir(out, { recursive: true });
  await page.goto(address());
  const views = await page.evaluate(async ([place, w]) => (await window.ready).around(place, 14, w), [values.around, 20] as const);
  const [across, down] = [3, 5];
  for (let i = 0; i < views.length; i++) {
    still = join(scratch, `${String(i).padStart(3, "0")}.jpg`);
    await page.evaluate(async ([view, w, h]) => (await window.ready).picture(view, w, h), [views[i].view, 1280, 720] as const);
    const { stand, yaw } = views[i].view;
    console.log(`${values.around} ${1 + Math.floor(i / (across * down))}:${1 + (i % (across * down))}  ${views[i].surface}  --stand=${stand.map((v) => v.toFixed(1)).join()} --yaw=${yaw.toFixed(2)}`);
  }
  await $`ffmpeg -y -loglevel error -i ${join(scratch, "%03d.jpg")} -vf ${`scale=640:360,tile=${across}x${down}:padding=4`} ${join(out, `${values.around}-%d.jpg`)}`;
} else if (values.views) {
  await page.goto(address());
  const views: View[] = await Bun.file(values.views).json();
  for (let i = 0; i < views.length; i++) {
    still = join(scratch, `${String(i).padStart(3, "0")}.jpg`);
    await page.evaluate(async ([view, w, h]) => (await window.ready).picture(view, w, h), [views[i], width, height] as const);
  }
  await $`ffmpeg -y -loglevel error -i ${join(scratch, "%03d.jpg")} -vf ${`scale=960:-2,tile=${Math.min(3, views.length)}x${Math.ceil(views.length / 3)}:padding=4`} -q:v 2 ${values.out ?? "views.jpg"}`;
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
    await page.evaluate(async (r) => (await window.ready).still(r), { at, look, stand, float: values.float, width, height });
  }
} else {
  const [from, to] = [Number(values.from ?? 0), Number(values.to ?? (FLIGHTS[values.flight ?? ""] ?? TOURS[values.tour ?? ""])?.length ?? 45)];
  const out = values.out ?? join(import.meta.dir, "../../concepts/prototype.mp4");
  await page.goto(address());
  const stand = values.stand?.split(",").map(Number);
  const look = { yaw: Number(values.yaw ?? 0), pitch: Number(values.pitch ?? 0) };
  await page.evaluate(async (r) => (await window.ready).sound(r), { begin: from, end: to, stand, look });
  if (out.endsWith(".wav")) await Bun.write(out, Bun.file(sound));
  else {
    await page.evaluate(async (r) => (await window.ready).film(r), { from, to, width, height });
    await $`ffmpeg -y -loglevel error -framerate 60 -f h264 -i ${video} -i ${sound} -c:v copy -bsf:v setts=ts=N/60/TB:duration=1/60/TB -c:a aac -b:a 256k -movflags +faststart -shortest ${out}`;
  }
  console.log(out);
}
await rm(scratch, { recursive: true });
// The work is done, so the turn goes back first. Closing the browser has hung after Chrome was already gone, so it gets ten seconds.
await release();
await Promise.race([browser.close(), Bun.sleep(10_000)]);
server.stop(true);
process.exit();
