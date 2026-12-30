import { fly } from "./free-float";
import { createGame } from "./game";
import { loading, startup } from "./loading";
import type { Input, Player } from "./movement/player";
import { costTable } from "./look/costs";
import { createInk, download } from "./pause";
import { createRecorder, createReport } from "./report";
import { createRoute } from "./route";
import { TOURS } from "./capture/tours";
import { WEATHERS, type WeatherName, rainIn, seaIn, weatherFrom } from "./look/weather";
import { loadShore } from "./sound/shore";
import { createSound } from "./sound/sound";
import { shortcut, startAt } from "./shortcuts";

const canvas = document.querySelector<HTMLCanvasElement>("#picture")!;
const cover = document.querySelector<HTMLButtonElement>("body > button")!;
const bar = document.querySelector("progress")!;
const ink = createInk(canvas, document.querySelector<HTMLCanvasElement>("#ink")!);
const game = await createGame(canvas, weatherFrom(location.search), undefined, startup(loading(bar)));
// Load the shore recording in the background; sound only starts after the player clicks the cover.
const shoreReady = loadShore();

const input: Input = { move: { x: 0, y: 0 }, yaw: 0, pitch: 0, jump: false, hook: false, crouch: false };
const held = new Set<string>();
/** Taps shorter than a frame still count for one. */
const tapped = new Set<string>();
const recorder = createRecorder();
function begin(player: Player) {
  held.clear();
  tapped.clear();
  input.move.x = input.move.y = 0;
  input.jump = input.hook = input.crouch = false;
  input.yaw = player.yaw;
  input.pitch = player.pitch;
  game.restart(player, input);
  recorder.reset();
}
function visit(slug: string) {
  const player = startAt(slug);
  if (player) begin(player);
}
const asked = new URLSearchParams(location.search);
const place = asked.get("place");
if (place) visit(place);
/** The tour that plays by itself until the player presses a key or moves the mouse. The address or the pause view picks it. */
let route: ReturnType<typeof createRoute> | undefined;
const float = (on: boolean) => {
  game.float(on);
  document.body.classList.toggle("floating", on);
};
const replayRoute = () => {
  if (!route) return;
  if (game.floating) float(false);
  begin(route.begin());
};
const playTour = (name: string) => {
  const tour = TOURS[name];
  if (!tour) return;
  route = createRoute(tour);
  replayRoute();
  document.body.classList.add("touring");
  document.querySelector("#tour")!.textContent = name;
};
const tourName = asked.get("tour");
if (tourName) playTour(tourName);
const picker = document.querySelector("nav")!;
for (const name of Object.keys(TOURS)) {
  const button = picker.appendChild(document.createElement("button"));
  button.textContent = name;
  button.addEventListener("click", () => {
    playTour(name);
    lock();
  });
}
/** Keys that leave a route running, like − and +: they change how it is shown, not where Pim goes. */
const WATCHING = ["KeyP", "KeyT", "KeyH", "KeyF", "KeyL", "KeyM", "KeyI"];
let mode: "cover" | "playing" | "paused" = "cover";
/** How fast the game runs. Slowed down, moments that are over in a blink can be paused on and reported. */
const SPEEDS = ["1", "½", "¼"];
let slowed = 0;
/** How far a look turns for the same movement of the mouse. */
let sensitivity = 1;
const setSensitivity = (value: number) => {
  sensitivity = Math.max(0.2, Math.min(10, value));
  localStorage.setItem("sensitivity", `${sensitivity}`);
  document.querySelector("#sensitivity")!.textContent = sensitivity.toFixed(1);
};
setSensitivity(Number(localStorage.getItem("sensitivity")) || 1);
/** Raw input skips the speed and acceleration set in the system. */
let raw = false;
const setRaw = (on: boolean) => {
  raw = on;
  localStorage.setItem("raw", `${raw}`);
  document.querySelector("#raw")!.textContent = raw ? "on" : "off";
};
setRaw(localStorage.getItem("raw") !== "false");
/** The commit the published game was built from. A local server has none. */
declare const __COMMIT__: string | undefined;
if (typeof __COMMIT__ !== "undefined") document.querySelector("#commit")!.textContent = __COMMIT__;
let soundReady: Promise<ReturnType<typeof createSound<AudioContext>>> | undefined;
let sound: ReturnType<typeof createSound<AudioContext>> | undefined;

/** How many lines the picture is drawn with at most. It is scaled to the screen. */
const SHARPNESS = [720, 900, 1080, 1440];
let sharpness = Number(localStorage.getItem("sharpness")) || 900;
const fit = () => {
  const lines = Math.min(sharpness, innerHeight * devicePixelRatio);
  game.resize(Math.round((lines * innerWidth) / innerHeight), Math.round(lines));
  ink.clear();
  if (mode === "paused") redraw();
};
const redraw = () => game.frame(0, () => input);
addEventListener("resize", fit);
const setSharpness = (lines: number) => {
  sharpness = lines;
  localStorage.setItem("sharpness", `${lines}`);
  document.querySelector("#sharpness")!.textContent = `${lines}`;
  fit();
};
setSharpness(sharpness);

const lock = async () => {
  try {
    await canvas.requestPointerLock({ unadjustedMovement: raw });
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
  if (!soundReady) {
    const context = new AudioContext();
    soundReady = shoreReady.then((shore) => {
      sound = createSound(context, shore);
      if (mode === "playing") sound.context.resume();
      else sound.context.suspend();
      return sound;
    });
  }
  lock();
});
document.addEventListener("pointerlockchange", () => {
  if (document.pointerLockElement === canvas) {
    // A route waits for the player behind the cover.
    if (mode === "cover" && route?.running) replayRoute();
    enter("playing");
  } else if (mode === "playing") enter("cover");
});

/** Where the picture was taken, so that a screenshot says how to find the spot again. */
const spot = () => {
  const { x, y, z } = game.player.position;
  const degrees = (angle: number) => Math.round((angle * 180) / Math.PI);
  return `blend x${x.toFixed(1)} y${y.toFixed(1)} z${z.toFixed(1)} yaw${degrees(input.yaw)} pitch${degrees(input.pitch)} ${game.weather.to}`;
};

/** How many frames were drawn and what they cost, twice a second. */
const readout = document.querySelector("pre")!;
let frames = 0;
let counted = performance.now();
setInterval(() => {
  const now = performance.now();
  document.querySelector("#fps")!.textContent = ((frames * 1000) / (now - counted)).toFixed(0);
  [frames, counted] = [0, now];
  if (readout.hidden || mode !== "playing") return;
  const { median, late, slowest } = recorder.pace();
  const passes = game.costs.take();
  if (passes.length) readout.textContent = `${median.toFixed(1)} ms between pictures, at most ${slowest[0].ms.toFixed(1)}, ${late} late in 30 s\n${costTable(passes)}`;
}, 500);

const form = document.querySelector("form")!;
const field = form.querySelector("input")!;
const ask = (text: string, open: boolean) => {
  field.value = "";
  field.placeholder = text;
  field.disabled = !open;
};
/** Hands something to the server that the page came from, and shows how many reports are in the batch there. Answers nothing if nobody listened. */
const tellServer = async (body?: FormData) => {
  const answer: { batch: number; told: boolean } | undefined = await fetch("./reports", { method: body ? "POST" : "GET", body }).then((answer) => (answer.ok ? answer.json() : undefined)).catch(() => undefined);
  document.body.dataset.batch = document.querySelector("#batch")!.textContent = `${answer?.batch ?? 0}`;
  return answer;
};
/** A report is sent once an agent has been told of it. Until then it only lies on the machine. */
const sentOrSaved = ({ told }: { told: boolean }) => (told ? "Sent" : "Saved");
/** Hands over the picture, what is in it and the last seconds of play. Where nobody listens, they are downloaded. */
const report = async (note: string, later: boolean) => {
  const files = {
    "picture.png": await ink.picture(),
    "report.json": new Blob([JSON.stringify({ ...createReport(game, note, ink.marks()), pace: recorder.pace(), cost: game.profile() }, (_, value) => (typeof value === "number" ? Number(value.toFixed(3)) : value), 1)], { type: "application/json" }),
    "replay.json": new Blob([JSON.stringify(recorder.recording())], { type: "application/json" }),
  };
  const body = new FormData();
  for (const [name, file] of Object.entries(files)) body.append(name, file, name);
  if (later) body.append("batch", "");
  const answer = await tellServer(body);
  if (!answer) for (const [name, file] of Object.entries(files)) download(`${spot()} ${name}`, file);
  ask(answer ? (later ? "In the batch" : sentOrSaved(answer)) : "Downloaded", false);
};
const submit = (later: boolean) => {
  const note = field.value;
  ask("Sending", false);
  report(note, later);
};
form.addEventListener("submit", (event) => {
  event.preventDefault();
  submit(false);
});
// What is typed is not a shortcut.
field.addEventListener("keydown", (event) => {
  event.stopPropagation();
  if (event.key === "Escape") form.hidden = true;
  if (event.key === "Enter" && event.shiftKey) {
    event.preventDefault();
    submit(true);
  }
});

document.addEventListener("keydown", (event) => {
  // Browser shortcuts still work in a pause.
  if (mode === "cover" || (mode === "paused" && (event.metaKey || event.ctrlKey))) return;
  event.preventDefault();
  if (event.repeat) return;
  if (mode === "playing" && route) {
    if (event.code === "KeyR") return replayRoute();
    if (!WATCHING.includes(event.code) && !["-", "+", "="].includes(event.key)) route.stop(input);
  }
  const place = event.shiftKey && shortcut(event.code);
  if (place) {
    if (mode === "playing") {
      visit(place.slug);
      document.querySelector("#place")!.textContent = place.name;
    }
    return;
  }
  if (event.code === "KeyH") document.body.classList.toggle("quiet");
  if (event.code === "KeyF") game.costs.on = !(readout.hidden = !readout.hidden);
  const weather = event.key === "0" ? "route" : (Object.keys(WEATHERS)[Number(event.key) - 1] as WeatherName | undefined);
  if (weather) {
    game.press(weather);
    if (!game.floating) recorder.press(weather);
  }
  if (mode === "paused") {
    if (weather) redraw();
    if (event.code === "KeyC") ink.clear();
    if (event.code === "KeyS") ink.picture().then((picture) => download(`${spot()}.png`, picture));
    if (event.code === "KeyR") {
      form.hidden = false;
      ask("Enter sends, Shift+Enter adds to the batch", true);
      field.focus();
    }
    if (event.code === "KeyB" && Number(document.body.dataset.batch)) {
      form.hidden = false;
      ask("Sending", false);
      tellServer(new FormData()).then((answer) => ask(answer ? sentOrSaved(answer) : "Not sent", false));
    }
    if (event.code === "KeyP") lock();
  } else if (event.code === "KeyP") {
    ink.clear();
    form.hidden = true;
    enter("paused");
    tellServer();
    document.exitPointerLock();
  } else if (event.code === "KeyM") {
    soundReady?.then(({ toggleMusic }) => toggleMusic());
  } else if (event.key === "-" || event.key === "+" || event.key === "=") {
    setSensitivity(event.key === "-" ? sensitivity / 1.25 : sensitivity * 1.25);
  } else if (event.code === "KeyI") {
    setRaw(!raw);
    lock();
  } else if (event.code === "KeyL") {
    setSharpness(SHARPNESS[(SHARPNESS.indexOf(sharpness) + 1) % SHARPNESS.length]);
  } else if (event.code === "KeyT") {
    slowed = (slowed + 1) % SPEEDS.length;
    document.querySelector("#speed")!.textContent = SPEEDS[slowed];
  } else if (event.code === "KeyN") {
    float(!game.floating);
    // A replay can't fly, so the next one starts where Pim drops.
    if (!game.floating) recorder.reset();
  } else {
    held.add(event.code);
    tapped.add(event.code);
  }
});
document.addEventListener("keyup", (event) => held.delete(event.code));
addEventListener("blur", () => held.clear());
document.addEventListener("mousedown", () => {
  if (mode !== "playing") return;
  route?.stop(input);
  input.hook = true;
});
document.addEventListener("mouseup", () => (input.hook = false));
document.addEventListener("mousemove", (event) => {
  if (mode !== "playing") return;
  // The browser also tells of a mouse that has not moved, when the pointer is caught.
  if (event.movementX || event.movementY) route?.stop(input);
  input.yaw -= event.movementX * 0.0021 * sensitivity;
  input.pitch = Math.max(-1.5, Math.min(1.5, input.pitch - event.movementY * 0.0021 * sensitivity));
});

const axis = (minus: string[], plus: string[]) => Number(plus.some((k) => held.has(k))) - Number(minus.some((k) => held.has(k)));
let last = performance.now();
const frame = (now: number) => {
  const between = now - last;
  const elapsed = Math.min(0.1, between / 1000);
  last = now;
  requestAnimationFrame(frame);
  if (mode === "paused") return;
  frames++;
  const begin = performance.now();
  input.move.x = axis(["KeyA", "ArrowLeft"], ["KeyD", "ArrowRight"]);
  input.move.y = axis(["KeyS", "ArrowDown"], ["KeyW", "ArrowUp"]);
  input.jump = held.has("Space") || tapped.has("Space");
  input.crouch = held.has("KeyC");
  tapped.clear();
  const events = game.frame(elapsed / 2 ** slowed, (player) => {
    if (game.floating) fly(player, input, held.has("ShiftLeft") || held.has("ShiftRight"));
    else {
      if (mode === "playing") route?.play(player, input);
      recorder.note(player, input);
    }
    return input;
  });
  if (cover.disabled) {
    bar.value = 1;
    cover.disabled = false;
    cover.focus();
  }
  if (mode === "playing") recorder.picture(between, performance.now() - begin, game.player);
  if (sound && mode === "playing") sound.update(game.player, events, sound.context.currentTime, rainIn(game.weather), seaIn(game.weather));
};
requestAnimationFrame(frame);
