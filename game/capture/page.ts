// The bot plays the real game one frame at a time, and every frame is handed to the capture tool.
import { createGame } from "../game";
import { createBot } from "../movement/bot";
import { FINISHES, type Style, WEATHERS, styleFrom } from "../look/style";
import { STEP, createPlayer, step } from "../movement/player";
import { soundtrack } from "../sound/sound";

const FPS = 60;
type Size = { width: number; height: number };
export type Clip = Size & { from: number; to: number };
export type Still = Size & { at: number; look?: { yaw: number; pitch: number } };

async function start() {
  const canvas = document.querySelector("canvas")!;
  const game = await createGame(canvas, styleFrom(location.search));
  const gl = canvas.getContext("webgl2")!;
  const send = async (path: string, body: Blob | Uint8Array<ArrayBuffer>) => void (await fetch(path, { method: "POST", body }));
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
    async still({ at, look, width, height }: Still) {
      game.resize(width, height);
      const bot = createBot();
      for (let t = 0; t < at; t += 1 / FPS) game.frame(1 / FPS, (p) => (look && t > at - 0.4 ? { ...bot(p), ...look } : bot(p)), t > at - 1.7);
      await send("/still", await new Promise<Blob>((done) => canvas.toBlob((blob) => done(blob!))));
    },
    /** The same moment in every weather (down) and every finish (across), on one sheet. */
    async compare(at: number, width: number, height: number) {
      game.resize(width, height);
      const bot = createBot();
      for (let t = 0; t < at; t += 1 / FPS) game.frame(1 / FPS, bot, t > at - 0.5);
      const [weathers, finishes] = [Object.keys(WEATHERS), Object.keys(FINISHES)];
      const [w, h, label] = [Math.round(width * 0.6), Math.round(height * 0.6), 34];
      const sheet = new OffscreenCanvas(w * finishes.length, (h + label) * weathers.length);
      const pen = sheet.getContext("2d")!;
      pen.font = "20px system-ui";
      pen.imageSmoothingQuality = "high";
      weathers.forEach((weather, row) =>
        finishes.forEach((finish, column) => {
          game.setStyle({ weather, finish } as Style);
          game.frame(0, bot);
          pen.fillStyle = "white";
          pen.fillText(`${weather}, ${finish}`, column * w + 10, row * (h + label) + 24);
          pen.drawImage(canvas, column * w, row * (h + label) + label, w - 4, h);
        }),
      );
      await send("/still", await sheet.convertToBlob({ type: "image/png" }));
    },
    async sound(from: number, to: number) {
      const player = createPlayer();
      const bot = createBot();
      const wav = await soundtrack(from, to, (update, until) => {
        while (player.time < until) {
          step(player, bot(player));
          update(player, player.events, player.time);
        }
      });
      await send("/sound", wav);
    },
    /** Milliseconds per frame on the graphics card, measured by waiting for each frame to finish. */
    /** Milliseconds per frame at some moments. The graphics card slows down when it waits, so frames are timed in a row. */
    async speed(at: number[], width: number, height: number) {
      game.resize(width, height);
      const bot = createBot();
      const one = new Uint8Array(4);
      const finish = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, one);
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
