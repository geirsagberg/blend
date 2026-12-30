// The bot plays the real game one frame at a time, and every frame is handed to the capture tool.
import { createGame } from "../game";
import { createBot as createRouteBot } from "../movement/bot";
import { gray } from "../look/paint";
import { WEATHERS, type WeatherName, rainIn, seaIn, weatherFrom } from "../look/weather";
import { hover, lift } from "../free-float";
import { forecast } from "../movement/forecast";
import { type Input, type Player, createPlayer, step } from "../movement/player";
import { SOUNDS, type SoundName, soundtrack } from "../sound/sound";
import { Vector3 } from "three";
import { LAND } from "../world/hills";
import { landAt } from "../world/land";
import { GROUND, STEAM } from "../world/level";
import { PLACES, placeAt } from "../places";
import type { View } from "../places/place";
import { FIRST_CAR, solids } from "../world/solids";
import { lookouts } from "./reach";
import { FLIGHTS } from "./flights";
import { TOURS } from "./tours";

const FPS = 60;
type Size = { width: number; height: number };
export type Clip = Size & { from: number; to: number };
export type Still = Size & { at: number; look?: { yaw: number; pitch: number }; stand?: number[]; float?: boolean };

async function start() {
  const asked = new URLSearchParams(location.search);
  const flight = FLIGHTS[asked.get("flight") ?? ""];
  const tour = flight ?? TOURS[asked.get("tour") ?? ""];
  const from = tour && new Vector3(...tour.start);
  const createBot = tour?.createBot ?? createRouteBot;
  const canvas = document.querySelector("canvas")!;
  gray.on = new URLSearchParams(location.search).has("gray");
  // Every weather keeps the direction of its sun. Its steam, clouds and dim light would hide the form.
  if (gray.on) for (const weather of Object.values(WEATHERS)) Object.assign(weather, { steam: 0, mist: 0, rain: 0, wet: 0, lamps: 0, drama: 0, open: 0, fill: 1, skyPower: 0.45, exposure: 2, sun: { ...weather.sun, power: 4 } });
  const game = await createGame(canvas, weatherFrom(location.search), from);
  await game.settled;
  const gl = canvas.getContext("webgl2")!;
  const send = async (path: string, body: Blob | Uint8Array<ArrayBuffer>) => void (await fetch(path, { method: "POST", body }));
  const one = new Uint8Array(4);
  /** Waits until the graphics card has drawn everything. */
  const finish = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, one);
  /** Stands still in a view for some frames, and says how many milliseconds each of the last ones took. */
  const look = ({ stand, yaw, pitch, weather }: View, settle: number, frames: number) => {
    game.keepWeather(weather);
    // Some views hang in the air, where the arms would reach out in front of the place.
    game.arms.visible = false;
    const play = (p: Player): Input => {
      p.position.fromArray(stand);
      p.velocity.set(0, 0, 0);
      return { move: { x: 0, y: 0 }, yaw, pitch, jump: false, hook: false };
    };
    for (let i = 0; i < settle; i++) game.frame(1 / FPS, play);
    finish();
    const begin = performance.now();
    for (let i = 0; i < frames; i++) game.frame(1 / FPS, play);
    finish();
    return (performance.now() - begin) / frames;
  };
  return {
    async film({ from, to, width, height }: Clip) {
      game.resize(width, height, flight?.fov);
      if (flight) game.float(true);
      const bot = createBot();
      let sent = Promise.resolve();
      const encoder = new VideoEncoder({
        output(chunk) {
          const bytes = new Uint8Array(chunk.byteLength);
          chunk.copyTo(bytes);
          sent = sent.then(() => send("/video", bytes));
        },
        error: (e) => console.error(e),
      });
      encoder.configure({ codec: "avc1.640034", width, height, framerate: FPS, bitrate: width * height * 22, avc: { format: "annexb" } });
      for (let i = 0; i < to * FPS; i++) {
        const t = i / FPS;
        if (game.floating && t >= (flight?.lands ?? Infinity)) {
          game.float(false);
          game.resize(width, height);
        }
        // What comes before the clip is played, but only its last moments are drawn.
        game.frame(1 / FPS, bot, t > from - 1.7);
        if (t < from) continue;
        const frame = new VideoFrame(canvas, { timestamp: (i * 1e6) / FPS });
        encoder.encode(frame, { keyFrame: i % FPS === 0 });
        frame.close();
        while (encoder.encodeQueueSize > 4) await new Promise((next) => encoder.addEventListener("dequeue", next, { once: true }));
      }
      await encoder.flush();
      await sent;
    },
    async still({ at, look, stand, float, width, height }: Still) {
      game.resize(width, height);
      const bot = createBot();
      const play = (p: Player): Input => {
        if (!stand) return { ...bot(p), ...look };
        p.position.fromArray(stand);
        p.velocity.set(0, 0, 0);
        return { move: { x: 0, y: 0 }, yaw: 0, pitch: 0, jump: false, hook: false, ...look };
      };
      for (let t = 0; t < at; t += 1 / FPS) {
        if (float && !game.floating && t > at - 0.4) game.float(true);
        game.frame(1 / FPS, t > at - 0.4 ? play : bot, t > at - 1.7);
      }
      await send("/still", await new Promise<Blob>((done) => canvas.toBlob((blob) => done(blob!))));
    },
    /** What a place looks like from one of its views, and how many milliseconds a frame takes there. */
    async view(place: string, name: string, width: number, height: number) {
      const view = PLACES.find((p) => p.name === place)!.views[name];
      game.resize(width, height, view.fov);
      if (view.at !== undefined) game.player.time = view.at - 61 / FPS;
      const each = look(view, 40, 20);
      look(view, 0, 1);
      await send("/still", await new Promise<Blob>((done) => canvas.toBlob((blob) => done(blob!))));
      return each;
    },
    /** Views at eye level, all the way around, from spots spread over everywhere Pim can get to in a place. */
    around(place: string, gap: number, most: number) {
      const spots = lookouts(gap).filter((spot) => spot.place === place);
      const every = Math.max(1, spots.length / most);
      return Array.from({ length: Math.min(most, spots.length) }, (_, i) => spots[Math.floor(i * every)]).flatMap(({ at, surface }, i) =>
        [0, 1, 2].map((turn) => ({ surface, view: { stand: at.toArray(), yaw: i * 0.7 + (turn * Math.PI * 2) / 3, pitch: turn === 2 ? -0.5 : -0.12, weather: placeAt(at.x, at.z)?.weather ?? (at.y > STEAM ? "afternoon" : "storm") } satisfies View })));
    },
    /** Solid things that are not drawn, or not on every side, as seen from everywhere Pim can get to. The ones that take up most of the view come first. */
    missing(gap: number) {
      game.resize(640, 360, 80);
      const [across, up] = [32, 18];
      const found = new Map<number, { rays: number; best: number; at: number[]; view: View }>();
      for (const { at } of lookouts(gap)) {
        for (let turn = 0; turn < 5; turn++) {
          const view: View = { stand: at.toArray(), yaw: (turn * Math.PI * 2) / 5, pitch: -0.15, weather: "clear" };
          look(view, 2, 1);
          const here = new Map<number, number[][]>();
          for (const { box, at } of game.missing(across, up)) if (box < FIRST_CAR) here.set(box, [...(here.get(box) ?? []), at]);
          for (const [box, spots] of here) {
            const known = found.get(box) ?? { rays: 0, best: 0, at: spots[0], view };
            known.rays += spots.length;
            if (spots.length > known.best) Object.assign(known, { best: spots.length, at: spots[spots.length >> 1], view });
            found.set(box, known);
          }
        }
      }
      return [...found].map(([box, each]) => ({ ...each, surface: solids[box].surface, size: solids[box].half.toArray().map((half) => half * 2) })).sort((a, b) => b.best - a.best);
    },
    async picture(view: View, width: number, height: number) {
      game.resize(width, height, view.fov ?? 75);
      if (view.at !== undefined) game.player.time = view.at - 25 / FPS;
      look(view, 24, 1);
      await send("/still", await new Promise<Blob>((done) => canvas.toBlob((blob) => done(blob!), "image/jpeg", 0.92)));
    },
    /** What a picture costs to draw from a spot, and what in it costs the most. */
    async profile(view: View, width: number, height: number) {
      game.resize(width, height, view.fov);
      if (view.at !== undefined) game.player.time = view.at - 61 / FPS;
      look(view, 40, 1);
      const frozen = game.profile();
      return { ...frozen, live: look(view, 4, 40) };
    },
    /** The same moment in every weather, side by side. */
    async compare(at: number, width: number, height: number) {
      game.resize(width, height);
      const bot = createBot();
      for (let t = 0; t < at; t += 1 / FPS) game.frame(1 / FPS, bot, t > at - 0.5);
      const weathers = Object.keys(WEATHERS) as WeatherName[];
      const [w, h] = [Math.round(width * 0.6), Math.round(height * 0.6)];
      const sheet = new OffscreenCanvas(w * weathers.length, h);
      const pen = sheet.getContext("2d")!;
      pen.imageSmoothingQuality = "high";
      weathers.forEach((weather, column) => {
        game.keepWeather(weather);
        game.frame(0, bot);
        pen.drawImage(canvas, column * w, 0, w - 4, h);
      });
      await send("/still", await sheet.convertToBlob({ type: "image/png" }));
    },
    /** With `stand`, Pim stands still there and looks the way `look` says. */
    async sound({ begin, end, stand, look }: { begin: number; end: number; stand?: number[]; look?: { yaw: number; pitch: number } }) {
      const player = createPlayer(stand ? new Vector3(...stand) : from, weatherFrom(location.search));
      const still = (): Input => ({ move: { x: 0, y: 0 }, yaw: 0, pitch: 0, jump: false, hook: false, ...look });
      const bot = stand ? still : createBot();
      const solo = asked.get("solo")?.split(",") as SoundName[] | undefined;
      const unknown = solo?.filter((name) => !SOUNDS.includes(name));
      if (unknown?.length) throw new Error(`No sound is called ${unknown.join(", ")}. The sounds are ${SOUNDS.join(", ")}.`);
      let floating = !!flight;
      const wav = await soundtrack(begin, end, (update, until) => {
        while (player.time < until) {
          if (floating && player.time >= (flight?.lands ?? Infinity)) {
            floating = false;
            lift(player);
          }
          (floating ? hover : step)(player, bot(player));
          const weather = forecast(player.sky);
          update(player, player.events, player.time, rainIn(weather), seaIn(weather));
        }
      }, !asked.has("quiet"), solo);
      await send("/sound", wav);
    },
    /** The views that take longest: from spots along the route and the tours and on the roofs between them, all the way around, with the wide lens of a fast run. */
    slowest(count: number, width: number, height: number) {
      game.resize(width, height, 88);
      const spots: Vector3[] = [];
      for (const { createBot, length, start } of [{ createBot: createRouteBot, length: 45, start: undefined }, ...Object.values(TOURS)]) {
        const player = createPlayer(start && new Vector3(...start));
        const bot = createBot();
        while (player.time < length) {
          step(player, bot(player));
          if (spots.every((spot) => spot.distanceTo(player.position) > 18)) spots.push(player.position.clone());
        }
      }
      const roofs = new Map<string, Vector3>();
      for (const { center: { x, y, z }, half } of solids.slice(0, FIRST_CAR)) {
        if (Math.min(half.x, half.z) < 2.5) continue;
        const square = `${Math.round(x / 60)},${Math.round(z / 60)}`;
        if (y + half.y > (roofs.get(square)?.y ?? -Infinity)) roofs.set(square, new Vector3(x, y + half.y, z));
      }
      for (let x = -390; x < LAND.out; x += 60) for (let z = LAND.down + 30; z < LAND.up; z += 60) {
        const top = landAt(x, z);
        if (top > GROUND) roofs.set(`land ${x},${z}`, new Vector3(x, top, z));
      }
      for (const roof of roofs.values()) if (spots.every((spot) => spot.distanceTo(roof) > 30)) spots.push(roof);
      const views = spots.flatMap((spot) => {
        const weather = placeAt(spot.x, spot.z)?.weather ?? (spot.y > STEAM ? "afternoon" : "storm");
        return Array.from({ length: 6 }, (_, i): View => ({ stand: spot.toArray(), yaw: (i * Math.PI) / 3, pitch: -0.1, weather }));
      });
      // Other work on the machine slows down many views in a row, so each is timed in several rounds and its best time counts.
      const timed = (list: View[], rounds: number, settle: number, frames: number) => {
        const out = list.map((view) => ({ view, each: Infinity }));
        for (let round = 0; round < rounds; round++) for (const one of out) one.each = Math.min(one.each, look(one.view, settle, frames));
        return out.sort((a, b) => b.each - a.each);
      };
      // A quick look finds the ones worth timing well.
      const worst = timed(views, 2, 2, 4).slice(0, count * 5).map(({ view }) => view);
      return { views: views.length, worst: timed(worst, 3, 8, 24).slice(0, count) };
    },
    /** Milliseconds per frame at some moments. The graphics card slows down when it waits, so frames are timed in a row. */
    async speed(at: number[], width: number, height: number) {
      game.resize(width, height);
      const bot = createBot();
      const ROW = 20;
      const out: string[] = [];
      let i = 0;
      for (const moment of at.sort((a, b) => a - b)) {
        for (; i < moment * FPS - ROW / 2; i++) game.frame(1 / FPS, bot, i > moment * FPS - ROW);
        finish();
        const begin = performance.now();
        for (let k = 0; k < ROW; k++, i++) game.frame(1 / FPS, bot);
        finish();
        out.push(`${moment.toFixed(1)} s: ${((performance.now() - begin) / ROW).toFixed(1)} ms`);
      }
      return out;
    },
  };
}

declare global {
  interface Window {
    ready: ReturnType<typeof start>;
  }
}
window.ready = start();
