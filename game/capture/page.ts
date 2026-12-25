// The bot plays the real game one frame at a time, and every frame is handed to the capture tool.
import { createGame } from "../game";
import { createBot } from "../movement/bot";
import { STEP, createPlayer, step } from "../movement/player";
import { soundtrack } from "../sound/sound";

const FPS = 60;
type Size = { width: number; height: number };
export type Clip = Size & { from: number; to: number };
export type Still = Size & { at: number; look?: { yaw: number; pitch: number } };

async function start() {
  const canvas = document.querySelector("canvas")!;
  const game = await createGame(canvas);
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
    async speed(at: number[], width: number, height: number) {
      game.resize(width, height);
      const bot = createBot();
      const one = new Uint8Array(4);
      const out: string[] = [];
      for (let i = 0; i < Math.max(...at) * FPS + 1; i++) {
        const wanted = at.some((t) => Math.abs(t - i / FPS) < 0.2);
        const begin = performance.now();
        game.frame(1 / FPS, bot, wanted);
        if (!wanted) continue;
        const queued = performance.now() - begin;
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, one);
        if (at.some((t) => Math.abs(t - i / FPS) < 0.009)) out.push(`${(i / FPS).toFixed(1)} s: ${(performance.now() - begin).toFixed(1)} ms (${queued.toFixed(1)} on the processor)`);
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
