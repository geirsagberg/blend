// The bot plays the real game one frame at a time, and every frame is handed to the capture tool.
import { createGame } from "../game";
import { createBot as createRouteBot } from "../movement/bot";
import { WEATHERS, type WeatherName, createForecast, rainIn, weatherFrom } from "../look/weather";
import { type Input, type Player, STEP, createPlayer, step } from "../movement/player";
import { soundtrack } from "../sound/sound";
import { Vector3 } from "three";
import { PLACES } from "../world/places";
import { TOURS } from "./tours";

const FPS = 60;
type Size = { width: number; height: number };
export type Clip = Size & { from: number; to: number };
export type Still = Size & { at: number; look?: { yaw: number; pitch: number }; stand?: number[] };

async function start() {
  const tour = TOURS[new URLSearchParams(location.search).get("tour") ?? ""];
  const from = tour && new Vector3(...tour.start);
  const createBot = tour?.createBot ?? createRouteBot;
  const canvas = document.querySelector("canvas")!;
  const game = await createGame(canvas, weatherFrom(location.search), from);
  const gl = canvas.getContext("webgl2")!;
  const send = async (path: string, body: Blob | Uint8Array<ArrayBuffer>) => void (await fetch(path, { method: "POST", body }));
  const one = new Uint8Array(4);
  /** Waits until the graphics card has drawn everything. */
  const finish = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, one);
  return {
    async film({ from, to, width, height }: Clip) {
      game.resize(width, height);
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
      encoder.configure({ codec: "avc1.64002a", width, height, framerate: FPS, bitrate: width * height * 22, avc: { format: "annexb" } });
      for (let i = 0; i < to * FPS; i++) {
        const t = i / FPS;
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
    async still({ at, look, stand, width, height }: Still) {
      game.resize(width, height);
      const bot = createBot();
      const play = (p: Player): Input => {
        if (!stand) return { ...bot(p), ...look };
        p.position.fromArray(stand);
        p.velocity.set(0, 0, 0);
        return { move: { x: 0, y: 0 }, yaw: 0, pitch: 0, jump: false, hook: false, ...look };
      };
      for (let t = 0; t < at; t += 1 / FPS) game.frame(1 / FPS, t > at - 0.4 ? play : bot, t > at - 1.7);
      await send("/still", await new Promise<Blob>((done) => canvas.toBlob((blob) => done(blob!))));
    },
    /** What a place looks like from one of its views, and how many milliseconds a frame takes there. */
    async view(place: string, name: string, width: number, height: number) {
      const { stand, yaw, pitch, weather, at, fov } = PLACES.find((p) => p.name === place)!.views[name];
      game.resize(width, height, fov);
      game.keepWeather(weather);
      if (at !== undefined) game.player.time = at - 61 / FPS;
      // Some views hang in the air, where the arms would reach out in front of the place.
      game.arms.visible = false;
      const play = (p: Player): Input => {
        p.position.fromArray(stand);
        p.velocity.set(0, 0, 0);
        return { move: { x: 0, y: 0 }, yaw, pitch, jump: false, hook: false };
      };
      for (let i = 0; i < 40; i++) game.frame(1 / FPS, play);
      finish();
      const begin = performance.now();
      for (let i = 0; i < 20; i++) game.frame(1 / FPS, play);
      finish();
      const each = (performance.now() - begin) / 20;
      game.frame(1 / FPS, play);
      await send("/still", await new Promise<Blob>((done) => canvas.toBlob((blob) => done(blob!))));
      return each;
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
    async sound(begin: number, end: number) {
      const player = createPlayer(from);
      const bot = createBot();
      const forecast = createForecast();
      const kept = weatherFrom(location.search);
      if (kept) forecast.keep(kept);
      const wav = await soundtrack(begin, end, (update, until) => {
        while (player.time < until) {
          step(player, bot(player));
          if (!kept) forecast.step(player, STEP);
          update(player, player.events, player.time, rainIn(forecast.now));
        }
      });
      await send("/sound", wav);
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
