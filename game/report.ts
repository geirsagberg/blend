// What an agent needs to see what the player saw, and to live through the last seconds of it again.
import type { createGame } from "./game";
import type { WeatherKey } from "./movement/forecast";
import type { Input, Player } from "./movement/player";
import { type Described, describeSolids } from "./recorded-solids";
import { city } from "./world/city";
import { placeAt } from "./places";

/** What the player holds: for how many steps, move x and y, yaw, pitch, jump, hook and crouch. */
type Held = [steps: number, x: number, y: number, yaw: number, pitch: number, jump: boolean, hook: boolean, crouch?: boolean];
/** The state at the start with the weather in it, the solids it points at, and then every change of input. A weather key stands by its name between the steps it was pressed between. */
export type Recording = { start: Player; solids?: Described; inputs: (Held | WeatherKey)[] };

/** Seconds that a recorder remembers, and steps between the moments a recording can start at. */
const [MEMORY, PART] = [30, 120];
/** A picture that comes later than this missed its turn on a screen with 60 pictures a second. */
const LATE = 18;
type Moment = { time: number; stand: number[]; yaw: number; pitch: number };

/** Remembers the last seconds of play. */
export function createRecorder() {
  let parts: { start: string; solids: Described; steps: number; inputs: Recording["inputs"] }[] = [];
  let pictures: { ms: number; script: number; at: Moment }[] = [];
  return {
    reset() {
      parts = [];
      pictures = [];
    },
    /** Call it before every step. */
    note(player: Player, { move, yaw, pitch, jump, hook, crouch = false }: Input) {
      if (!parts.length || parts.at(-1)!.steps === PART) parts = [...parts, { start: JSON.stringify(player), solids: describeSolids(player), steps: 0, inputs: [] }].slice(-MEMORY - 1);
      const part = parts.at(-1)!;
      part.steps++;
      const last = part.inputs.at(-1);
      if (typeof last === "object" && last[1] === move.x && last[2] === move.y && last[3] === yaw && last[4] === pitch && last[5] === jump && last[6] === hook && last[7] === crouch) last[0]++;
      else part.inputs.push([1, move.x, move.y, yaw, pitch, jump, hook, crouch]);
    },
    /** Call it when a weather key is pressed. Before the first step it is part of the start. */
    press(key: WeatherKey) {
      parts.at(-1)?.inputs.push(key);
    },
    /** Call it after every picture, with the milliseconds since the one before and the milliseconds of script it took. */
    picture(ms: number, script: number, { time, position, yaw, pitch }: Player) {
      pictures.push({ ms, script, at: { time, stand: position.toArray(), yaw, pitch } });
      if (pictures.length > 120 * MEMORY) pictures.shift();
    },
    recording: (): Recording | null => (parts.length ? { start: JSON.parse(parts[0].start), solids: parts[0].solids, inputs: parts.flatMap(({ inputs }) => inputs) } : null),
    /** Milliseconds between pictures, and where the slowest ones were. */
    pace() {
      const sorted = pictures.toSorted((a, b) => b.ms - a.ms);
      return { pictures: sorted.length, median: sorted[sorted.length >> 1]?.ms, late: sorted.filter(({ ms }) => ms > LATE).length, slowest: sorted.slice(0, 8) };
    },
  };
}

/** The models that stand closest to a spot, measured to where each has its foot. */
const modelsNear = (x: number, y: number, z: number) =>
  [...city.spots]
    .flatMap(([model, places]) => places.map(({ elements: [, , , , , , , , , , , , a, b, c] }) => ({ model, position: [a, b, c], away: Math.hypot(a - x, b - y, c - z) })))
    .sort((a, b) => a.away - b.away)
    .slice(0, 5);

/** `marks` are what the player drew, each as the middle and the end of a stroke, from -1 to 1 across the picture and up it. */
export function createReport({ player, weather, seen, floating }: Awaited<ReturnType<typeof createGame>>, note: string, marks: { middle: number[]; end: number[] }[]) {
  const look = ([x, y]: number[]) => {
    const { point, ...rest } = seen(x, y);
    return { picture: [x, y], point, ...rest, models: point && modelsNear(point.x, point.y, point.z) };
  };
  const { x, y, z } = player.position;
  return {
    note,
    address: location.href,
    place: placeAt(x, z)?.name ?? null,
    weather,
    again: `bun run capture --still 2 --stand=${[x, y, z].map((v) => v.toFixed(2))} --yaw=${player.yaw.toFixed(3)} --pitch=${player.pitch.toFixed(3)} --weather ${weather.to}${floating ? " --float" : ""} --out <folder>`,
    ahead: look([0, 0]),
    drawn: marks.map(({ middle, end }) => ({ middle: look(middle), end: look(end) })),
    player,
  };
}
