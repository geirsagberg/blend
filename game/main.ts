import { createGame } from "./game";
import type { Input } from "./movement/player";
import { createInk } from "./pause";
import { FINISHES, WEATHERS, styleFrom } from "./look/style";
import { createSound } from "./sound/sound";

const canvas = document.querySelector<HTMLCanvasElement>("#picture")!;
const cover = document.querySelector("button")!;
const style = styleFrom(location.search);
const ink = createInk(canvas, document.querySelector<HTMLCanvasElement>("#ink")!);
const game = await createGame(canvas, style);

const input: Input = { move: { x: 0, y: 0 }, yaw: 0, pitch: 0, jump: false, hook: false };
const held = new Set<string>();
/** Taps shorter than a frame still count for one. */
const tapped = new Set<string>();
let mode: "cover" | "playing" | "paused" = "cover";
let sound: ReturnType<typeof createSound<AudioContext>> | undefined;

// The picture is drawn at up to 900 lines and scaled, which keeps the brushwork the same size on every screen.
const fit = () => {
  const lines = Math.min(900, innerHeight * devicePixelRatio);
  game.resize(Math.round((lines * innerWidth) / innerHeight), Math.round(lines));
  ink.clear();
  if (mode === "paused") redraw();
};
const redraw = () => game.frame(0, () => input);
addEventListener("resize", fit);
fit();

const lock = async () => {
  try {
    await canvas.requestPointerLock({ unadjustedMovement: true });
  } catch {
    await canvas.requestPointerLock();
  }
};
const enter = (next: typeof mode) => {
  mode = document.body.dataset.mode = next;
  held.clear();
  input.hook = false;
  if (mode === "playing") sound?.context.resume();
  else sound?.context.suspend();
};
cover.addEventListener("click", () => {
  sound ??= createSound(new AudioContext());
  lock();
});
document.addEventListener("pointerlockchange", () => {
  if (document.pointerLockElement === canvas) enter("playing");
  else if (mode === "playing") enter("cover");
});

/** Where the picture was taken, so that a screenshot says how to find the spot again. */
const spot = () => {
  const { x, y, z } = game.player.position;
  const degrees = (angle: number) => Math.round((angle * 180) / Math.PI);
  return `blend x${x.toFixed(1)} y${y.toFixed(1)} z${z.toFixed(1)} yaw${degrees(input.yaw)} pitch${degrees(input.pitch)} ${style.weather} ${style.finish}`;
};
document.addEventListener("keydown", (event) => {
  // Browser shortcuts still work in a pause.
  if (mode === "cover" || (mode === "paused" && (event.metaKey || event.ctrlKey))) return;
  event.preventDefault();
  if (event.repeat) return;
  if (event.code === "KeyH") document.body.classList.toggle("quiet");
  // 1-3 change the weather and 4-6 the finish, to compare them on the same spot.
  const picked = Number(event.key) - 1;
  const weather = Object.keys(WEATHERS)[picked] as keyof typeof WEATHERS | undefined;
  const finish = Object.keys(FINISHES)[picked - 3] as keyof typeof FINISHES | undefined;
  if (weather || finish) game.setStyle(Object.assign(style, weather && { weather }, finish && { finish }));
  if (mode === "paused") {
    if (weather || finish) redraw();
    if (event.code === "KeyC") ink.clear();
    if (event.code === "KeyS") ink.save(spot());
    if (event.code === "KeyP") lock();
  } else if (event.code === "KeyP") {
    ink.clear();
    enter("paused");
    document.exitPointerLock();
  } else {
    held.add(event.code);
    tapped.add(event.code);
  }
});
document.addEventListener("keyup", (event) => held.delete(event.code));
addEventListener("blur", () => held.clear());
document.addEventListener("mousedown", () => mode === "playing" && (input.hook = true));
document.addEventListener("mouseup", () => (input.hook = false));
document.addEventListener("mousemove", (event) => {
  if (mode !== "playing") return;
  input.yaw -= event.movementX * 0.0021;
  input.pitch = Math.max(-1.5, Math.min(1.5, input.pitch - event.movementY * 0.0021));
});

const axis = (minus: string[], plus: string[]) => Number(plus.some((k) => held.has(k))) - Number(minus.some((k) => held.has(k)));
let last = performance.now();
const frame = (now: number) => {
  const elapsed = Math.min(0.1, (now - last) / 1000);
  last = now;
  requestAnimationFrame(frame);
  if (mode === "paused") return;
  input.move.x = axis(["KeyA", "ArrowLeft"], ["KeyD", "ArrowRight"]);
  input.move.y = axis(["KeyS", "ArrowDown"], ["KeyW", "ArrowUp"]);
  input.jump = held.has("Space") || tapped.has("Space");
  tapped.clear();
  const events = game.frame(elapsed, () => input);
  if (sound && mode === "playing") sound.update(game.player, events, sound.context.currentTime);
};
requestAnimationFrame(frame);
