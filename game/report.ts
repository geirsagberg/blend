// What an agent needs to see what the player saw, and to live through the last seconds of it again.
import type { createGame } from "./game";
import type { Input, Player } from "./movement/player";
import { city } from "./world/city";
import { placeAt } from "./world/places";

/** The state at the start, and then every change of input: for how many steps, move x and y, yaw, pitch, jump and hook. */
export type Recording = { start: Player; inputs: [steps: number, x: number, y: number, yaw: number, pitch: number, jump: boolean, hook: boolean][] };

/** Seconds that a recorder remembers, and steps between the moments a recording can start at. */
const [MEMORY, PART] = [30, 120];

/** Remembers the last seconds of play. */
export function createRecorder() {
  let parts: { start: string; steps: number; inputs: Recording["inputs"] }[] = [];
  let pictures: number[] = [];
  return {
    /** Call it before every step. */
    note(player: Player, { move, yaw, pitch, jump, hook }: Input) {
      if (!parts.length || parts.at(-1)!.steps === PART) parts = [...parts, { start: JSON.stringify(player), steps: 0, inputs: [] }].slice(-MEMORY - 1);
      const part = parts.at(-1)!;
      part.steps++;
      const last = part.inputs.at(-1);
      if (last && last[1] === move.x && last[2] === move.y && last[3] === yaw && last[4] === pitch && last[5] === jump && last[6] === hook) last[0]++;
      else part.inputs.push([1, move.x, move.y, yaw, pitch, jump, hook]);
    },
    /** Call it for every picture, with the seconds since the one before. */
    picture(elapsed: number) {
      pictures = [...pictures, elapsed * 1000].slice(-120 * MEMORY);
    },
    recording: (): Recording | null => (parts.length ? { start: JSON.parse(parts[0].start), inputs: parts.flatMap(({ inputs }) => inputs) } : null),
    /** Milliseconds between pictures. */
    pace() {
      const sorted = pictures.toSorted((a, b) => a - b);
      const at = (share: number) => Number(sorted[Math.floor(share * (sorted.length - 1))]?.toFixed(1));
      return { median: at(0.5), slowest: at(1) };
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
export function createReport({ player, weather, seen }: Awaited<ReturnType<typeof createGame>>, note: string, marks: { middle: number[]; end: number[] }[]) {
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
    again: `bun run capture --still 2 --stand ${[x, y, z].map((v) => v.toFixed(2))} --yaw=${player.yaw.toFixed(3)} --pitch=${player.pitch.toFixed(3)} --weather ${weather.to} --out <folder>`,
    ahead: look([0, 0]),
    drawn: marks.map(({ middle, end }) => ({ middle: look(middle), end: look(end) })),
    player,
  };
}
