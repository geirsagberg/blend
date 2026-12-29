// THROWAWAY: cuts moments out of Geir's recordings, for the clip.   bun spikes/rope/cut.ts <folder with reports>
import { type Player, STEP, createPlayer } from "../../game/movement/player";
import { replay } from "../../game/replay";
import { createBuoys } from "../../game/world/floats";
const CUTS = [["2026-12-28-09-36-22", 0, 3.4], ["2026-12-28-09-13-20", 25, 27.6], ["2026-12-28-13-00-39", 8.3, 11.6]] as const;
const parts = [];
for (const [name, from, to] of CUTS) {
  const r = await Bun.file(`${process.argv[2]}/${name}/replay.json`).json();
  const first = { ...JSON.parse(JSON.stringify(createPlayer())), ...r.start, buoys: createBuoys(), rope: null };
  const inputs = r.inputs.flatMap(([n, ...rest]: number[]) => Array(n).fill(rest));
  const [a, b] = [Math.round(from / STEP), Math.round(to / STEP)];
  let start = JSON.stringify(first), n = 0;
  replay({ start: first, inputs: r.inputs }, (p: Player) => { if (++n === a) start = JSON.stringify(p); });
  parts.push({ name, start: JSON.parse(start), inputs: inputs.slice(a, b) });
}
await Bun.write(new URL("clip.json", import.meta.url), JSON.stringify(parts));
