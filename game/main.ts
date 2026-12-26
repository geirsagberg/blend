import { DefaultLoadingManager, Vector3 } from "three";
import { createGame } from "./game";
import type { Input } from "./movement/player";
import { createInk } from "./pause";
import { WEATHERS, type WeatherName, rainIn, weatherFrom } from "./look/weather";
import { createSound } from "./sound/sound";
import { PLACES } from "./world/places";

const canvas = document.querySelector<HTMLCanvasElement>("#picture")!;
const cover = document.querySelector("button")!;
const bar = document.querySelector("progress")!;
const ink = createInk(canvas, document.querySelector<HTMLCanvasElement>("#ink")!);
/** `?place=harbor` starts the game there. */
const asked = PLACES.find(({ name }) => name === new URLSearchParams(location.search).get("place"));
const start = asked && Object.values(asked.views)[0];
// More files turn up while the first ones load, so the line waits instead of moving back.
DefaultLoadingManager.onProgress = (_, loaded, total) => (bar.value = Math.max(bar.value, loaded / total));
const game = await createGame(canvas, weatherFrom(location.search), start && new Vector3(...start.stand));

const input: Input = { move: { x: 0, y: 0 }, yaw: start?.yaw ?? 0, pitch: start?.pitch ?? 0, jump: false, hook: false };
const held = new Set<string>();
/** Taps shorter than a frame still count for one. */
const tapped = new Set<string>();
let mode: "cover" | "playing" | "paused" = "cover";
let sound: ReturnType<typeof createSound<AudioContext>> | undefined;

// The picture is drawn at up to 900 lines and scaled, which keeps it quick on every screen.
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
cover.disabled = false;
cover.focus();
document.addEventListener("pointerlockchange", () => {
  if (document.pointerLockElement === canvas) enter("playing");
  else if (mode === "playing") enter("cover");
});

/** Where the picture was taken, so that a screenshot says how to find the spot again. */
const spot = () => {
  const { x, y, z } = game.player.position;
  const degrees = (angle: number) => Math.round((angle * 180) / Math.PI);
  return `blend x${x.toFixed(1)} y${y.toFixed(1)} z${z.toFixed(1)} yaw${degrees(input.yaw)} pitch${degrees(input.pitch)} ${game.weather.to}`;
};
document.addEventListener("keydown", (event) => {
  // Browser shortcuts still work in a pause.
  if (mode === "cover" || (mode === "paused" && (event.metaKey || event.ctrlKey))) return;
  event.preventDefault();
  if (event.repeat) return;
  if (event.code === "KeyH") document.body.classList.toggle("quiet");
  const picked = Object.keys(WEATHERS)[Number(event.key) - 1] as WeatherName | undefined;
  const weather = picked || event.key === "0";
  if (weather) game.keepWeather(picked);
  if (mode === "paused") {
    if (weather) redraw();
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
  if (sound && mode === "playing") sound.update(game.player, events, sound.context.currentTime, rainIn(game.weather));
};
requestAnimationFrame(frame);
