import { createGame } from "./game";
import type { Input } from "./movement/player";
import { FINISHES, WEATHERS, styleFrom } from "./look/style";
import { createSound } from "./sound/sound";

const canvas = document.querySelector("canvas")!;
const cover = document.querySelector("button")!;
const style = styleFrom(location.search);
const game = await createGame(canvas, style);

const input: Input = { move: { x: 0, y: 0 }, yaw: 0, pitch: 0, jump: false, hook: false };
const held = new Set<string>();
/** Taps shorter than a frame still count for one. */
const tapped = new Set<string>();
const playing = () => document.pointerLockElement === canvas;
let sound: ReturnType<typeof createSound<AudioContext>> | undefined;

// The picture is drawn at up to 900 lines and scaled, which keeps the brushwork the same size on every screen.
const fit = () => {
  const lines = Math.min(900, innerHeight * devicePixelRatio);
  game.resize(Math.round((lines * innerWidth) / innerHeight), Math.round(lines));
};
addEventListener("resize", fit);
fit();

cover.addEventListener("click", async () => {
  sound ??= createSound(new AudioContext());
  sound.context.resume();
  try {
    await canvas.requestPointerLock({ unadjustedMovement: true });
  } catch {
    await canvas.requestPointerLock();
  }
});
document.addEventListener("pointerlockchange", () => {
  cover.hidden = playing();
  held.clear();
  input.hook = false;
  if (!playing()) sound?.context.suspend();
});
document.addEventListener("keydown", (event) => {
  if (!playing()) return;
  held.add(event.code);
  if (!event.repeat) tapped.add(event.code);
  // 1-3 change the weather and 4-6 the finish, to compare them on the same spot.
  const picked = Number(event.key) - 1;
  const weather = Object.keys(WEATHERS)[picked] as keyof typeof WEATHERS | undefined;
  const finish = Object.keys(FINISHES)[picked - 3] as keyof typeof FINISHES | undefined;
  if (weather || finish) game.setStyle(Object.assign(style, weather && { weather }, finish && { finish }));
  event.preventDefault();
});
document.addEventListener("keyup", (event) => held.delete(event.code));
addEventListener("blur", () => held.clear());
document.addEventListener("mousedown", () => playing() && (input.hook = true));
document.addEventListener("mouseup", () => (input.hook = false));
document.addEventListener("mousemove", (event) => {
  if (!playing()) return;
  input.yaw -= event.movementX * 0.0021;
  input.pitch = Math.max(-1.5, Math.min(1.5, input.pitch - event.movementY * 0.0021));
});

const axis = (minus: string[], plus: string[]) => Number(plus.some((k) => held.has(k))) - Number(minus.some((k) => held.has(k)));
let last = performance.now();
const frame = (now: number) => {
  const elapsed = Math.min(0.1, (now - last) / 1000);
  last = now;
  input.move.x = axis(["KeyA", "ArrowLeft"], ["KeyD", "ArrowRight"]);
  input.move.y = axis(["KeyS", "ArrowDown"], ["KeyW", "ArrowUp"]);
  input.jump = held.has("Space") || tapped.has("Space");
  tapped.clear();
  const events = game.frame(elapsed, () => input);
  if (sound && playing()) sound.update(game.player, events, sound.context.currentTime);
  requestAnimationFrame(frame);
};
requestAnimationFrame(frame);
