// Films and cuts the trailer.
//   bun game/capture/trailer/trailer.ts <folder> [--draft]
// The folder holds `aphelion.mp3`, "Aphelion" by Scott Buckley (CC BY 4.0, www.scottbuckley.com.au), and gets the clips and the film.
// Clips that are there already are kept, so delete one to film it again. A draft is filmed at 1280x720.
import { mkdir } from "node:fs/promises";
import { join, resolve } from "node:path";
import { $ } from "bun";
import { chromium } from "playwright-core";
import { WEATHERS } from "../../look/weather";
import { foldPath } from "./fold";

/** The song has a beat every 0.75 seconds and a phrase every 12, counted from a hair before its start. */
const BEAT = 0.75, EARLY = 0.02;
/** `from` is where in the tour or flight the shot begins, and `beats` is how long it lasts. Without a `weather` it changes along the way. */
type Shot = { name: string; tour?: string; flight?: string; from?: number; beats: number; weather?: string; drawn?: boolean };

const spin: Shot[] = Object.keys(WEATHERS).map((weather, i) => ({ name: `spin-${weather}`, tour: "sail-swing", from: i * BEAT, beats: 1, weather }));

const SHOTS: Shot[] = [
  // The leap off the stage falls on a deep note of the bass.
  { name: "arrive", flight: "arrive", from: 12, beats: 60 },
  { name: "zipline", tour: "zipline", from: 0.8, beats: 16, weather: "sunset" },
  { name: "drawn", drawn: true, beats: 7 },
  { name: "arches", tour: "through-arches", from: 6.7, beats: 9, weather: "harvest" },
  { name: "combs", tour: "comb-ends", from: 1.55, beats: 20, weather: "afternoon" },
  { name: "baths", tour: "under-swimmers", from: 12.9, beats: 12, weather: "clear" },
  { name: "light", tour: "light-well", from: 0.5, beats: 8, weather: "ebb" },
  // Pim runs into the fan just after the cut.
  { name: "fan", tour: "to-fan", from: 0.2, beats: 14, weather: "dusk" },
  { name: "falls", flight: "falls", beats: 14, weather: "spray" },
  { name: "airship", tour: "graft-quay", from: 2.2, beats: 6, weather: "harvest" },
  { name: "station", tour: "station-ride", from: 32, beats: 24, weather: "swell" },
  ...spin,
  { name: "hillside", tour: "hillside-homes", from: 4.6, beats: 9, weather: "sunset" },
  { name: "leave", flight: "leave", from: 1.5, beats: 30, weather: "sunset" },
];
/** The parts of the song, as seconds in it, and how long each sounds together with the one before it. They meet where the chords and the loudness on both sides are most alike, with their beats aligned. The last part goes on to where the song dies away. */
const SONG = [{ from: 0, to: 16.5, blend: 0 }, { from: 103.5, to: 216, blend: 6 }, { from: 348, to: 422, blend: 3 }];
/** How long the sounds of two shots overlap. */
const OVERLAP = 0.4;
const CARD = 10.5;
/** How loud the city is under the music. */
const WORLD = 0.32;

const [folder, ...flags] = process.argv.slice(2);
if (!folder) throw new Error("Name the folder that holds aphelion.mp3.");
const draft = flags.includes("--draft");
const out = resolve(folder), clips = join(out, draft ? "clips-draft" : "clips");
const [filmed, size] = draft ? ["1280x720", [1280, 720]] : ["3840x2160", [2560, 1440]];
const [width, height] = size;
await mkdir(clips, { recursive: true });
const clip = (name: string) => join(clips, `${name}.mp4`);
/** The sound of a shot runs a little past its cut, and the last picture moves until it is dark. */
const SPARE = 0.5, DARK = 2;

async function film({ name, tour, flight, from = 0, beats, weather, drawn }: Shot) {
  if (await Bun.file(clip(name)).exists()) return;
  const to = from + beats * BEAT + SPARE + (name === SHOTS.at(-1)!.name ? DARK : 0);
  if (drawn) return draw(name, beats * BEAT + SPARE);
  await $`bun ${join(import.meta.dir, "../capture.ts")} ${tour ? ["--tour", tour] : flight ? ["--flight", flight] : []} ${weather ? ["--weather", weather] : []} --quiet --from ${from} --to ${to} --size ${filmed} --out ${clip(name)}`.quiet();
  console.log(name);
}

/** The drawn swing, and the card at the end. */
async function pages<T>(play: (page: import("playwright-core").Page) => Promise<T>) {
  const browser = await chromium.launch({ channel: "chromium" });
  const page = await browser.newPage({ viewport: { width, height } });
  await play(page);
  await browser.close();
}
const draw = (name: string, seconds: number) => pages(async (page) => {
  await page.goto(`file://${join(import.meta.dir, "fold.html")}`);
  await page.evaluate(([w, h, path, seconds]) => (window as unknown as { setup(...a: unknown[]): void }).setup(w, h, path, seconds), [width, height, foldPath(), seconds] as const);
  const frames = join(clips, name);
  await mkdir(frames, { recursive: true });
  for (let i = 0; i < seconds * 60; i++) {
    await page.evaluate((t) => (window as unknown as { draw(t: number): void }).draw(t), i / 60);
    await page.screenshot({ path: join(frames, `${String(i).padStart(4, "0")}.png`) });
  }
  await $`ffmpeg -y -loglevel error -framerate 60 -i ${join(frames, "%04d.png")} -f lavfi -i anullsrc=r=48000:cl=stereo -shortest -c:v libx264 -crf 12 -pix_fmt yuv420p -c:a aac ${clip(name)}`;
  await $`rm -r ${frames}`;
  console.log(name);
});
const card = join(clips, "card.png");
await pages(async (page) => {
  await page.goto(`file://${join(import.meta.dir, "card.html")}`);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: card, omitBackground: true });
});

// Three captures run side by side, as many as the queue lets.
const waiting = [...SHOTS];
await Promise.all([0, 1, 2].map(async () => {
  for (let shot = waiting.shift(); shot; shot = waiting.shift()) await film(shot);
}));

const length = SHOTS.reduce((sum, { beats }) => sum + beats * BEAT, 0);
const total = length + CARD;
// The video chip of the Mac reads the clips and compresses the film.
const inputs = SHOTS.flatMap(({ name }) => ["-hwaccel", "videotoolbox", "-i", clip(name)]);
const n = SHOTS.length;
const starts = SHOTS.map((_, i) => SHOTS.slice(0, i).reduce((sum, { beats }) => sum + beats * BEAT, 0));
const seconds = SHOTS.map(({ beats }) => beats * BEAT);
const filter = [
  ...SHOTS.map((_, i) => `[${i}:v]trim=duration=${seconds[i]! + (i === n - 1 ? DARK : 0)},setpts=PTS-STARTPTS,scale=${width}:${height}:flags=lanczos,setsar=1,fps=60,format=yuv420p[v${i}]`),
  `${SHOTS.map((_, i) => `[v${i}]`).join("")}concat=n=${n}:v=1[cut]`,
  `[cut]tpad=stop_mode=clone:stop_duration=${CARD},fade=t=in:d=0.8,fade=t=out:st=${length - 1.5}:d=${1.5 + DARK}[dim]`,
  `[${n + 1}:v]scale=${width}:${height},format=rgba,fade=t=in:st=${length + 1}:d=1.5:alpha=1,fade=t=out:st=${total - 1}:d=0.9:alpha=1[card]`,
  `[dim][card]overlay=format=auto,format=yuv420p[picture]`,
  ...SHOTS.map((_, i) => `[${i}:a]aresample=48000,atrim=duration=${seconds[i]! + OVERLAP},asetpts=PTS-STARTPTS,afade=t=in:d=${i ? OVERLAP : 2}:curve=qsin,afade=t=out:st=${seconds[i]!}:d=${OVERLAP}:curve=qsin,adelay=${Math.round(starts[i]! * 1000)}:all=1[a${i}]`),
  `${SHOTS.map((_, i) => `[a${i}]`).join("")}amix=inputs=${n}:normalize=0,volume=${WORLD},apad=whole_dur=${total},afade=t=out:st=${length - 3}:d=3[world]`,
  ...SONG.map(({ from, to, blend }, i) => `[${n}:a]atrim=${Math.max(0, from - EARLY - blend / 2)}:${to - EARLY + (SONG[i + 1]?.blend ?? 0) / 2},asetpts=PTS-STARTPTS[s${i}]`),
  `[s0][s1]acrossfade=d=${SONG[1]!.blend}:c1=qsin:c2=qsin[s01]`,
  `[s01][s2]acrossfade=d=${SONG[2]!.blend}:c1=qsin:c2=qsin,aresample=48000,atrim=duration=${total},afade=t=out:st=${total - 5}:d=5[music]`,
  `[music][world]amix=inputs=2:normalize=0,alimiter=limit=0.89:level=0[sound]`,
].join(";");
const movie = join(out, draft ? "blend-trailer-draft.mp4" : "blend-trailer.mp4");
await $`ffmpeg -y -loglevel error ${inputs} -i ${join(out, "aphelion.mp3")} -loop 1 -framerate 60 -t ${total} -i ${card} -filter_complex ${filter} -map [picture] -map [sound] -c:v h264_videotoolbox -profile:v high -b:v ${draft ? "12M" : "60M"} -c:a aac -b:a 320k -movflags +faststart -t ${total} ${movie}`;
console.log(movie, `${total.toFixed(1)} s`);
