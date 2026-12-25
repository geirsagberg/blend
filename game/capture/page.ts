// The bot plays the real game one frame at a time, and every frame is handed to the capture tool.
import { createGame } from "../game";
import { createBot } from "../movement/bot";
import { STEP, createPlayer, step } from "../movement/player";
import { soundtrack } from "../sound/sound";

const FPS = 60;
export type Request = { from: number; to: number; every: number; width: number; height: number; look?: { yaw: number; pitch: number } };

async function start() {
  const canvas = document.querySelector("canvas")!;
  const game = await createGame(canvas);
  const gl = canvas.getContext("webgl2")!;
  return {
    async picture({ from, to, every, width, height, look }: Request) {
      game.resize(width, height);
      const bot = createBot();
      // The run up to the first frame is played without drawing.
      const pixels = new Uint8Array(width * height * 4);
      let sent = Promise.resolve();
      let count = 0;
      for (let i = 0; i < to * FPS; i++) {
        const t = i / FPS;
        const wanted = t >= from && (count = count + 1) % every === 0;
        game.frame(1 / FPS, (p) => (look && t > from - 0.4 ? { ...bot(p), ...look } : bot(p)), wanted || t > from - 1.7);
        if (!wanted) continue;
        gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
        await sent;
        sent = fetch("/frame", { method: "POST", body: pixels.slice() }).then(() => {});
      }
      await sent;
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
      await fetch("/sound", { method: "POST", body: wav });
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
