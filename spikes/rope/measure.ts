// Throwaway: how every catch in Geir's reports and the tours goes, from bite to taut, and what the straight line passes through.
//   [WRAP=1] [SNUG=1] [PART=reports|tours] bun spikes/rope/measure.ts <folder with reports>
import { readdirSync } from "node:fs";
import { Vector3 } from "three";
import { EYE, FEEL, type Player, STEP, createPlayer, step } from "../../game/movement/player";
import { createBot } from "../../game/movement/bot";
import { raycast } from "../../game/movement/solid";
import { solids, moveSolids } from "../../game/world/solids";
import { TOURS } from "../../game/capture/tours";
import { createBuoys } from "../../game/world/floats";
import { TRY, stats } from "../../game/movement/wrap";
import { replay } from "../../game/replay";

type Catch = { run: string; at: number; kind: string; length: number; target: number; closing: number; bite: number; taut: number | null; slack: number; jerk: number; held: number; blocked: number; first: string; again: number[]; bends: number; out: number; };
export const catches: Catch[] = [];
/** Milliseconds of whole steps with the line out, from the end of one look to the start of the next. */
export const whole: number[] = [];
let left = 0;
const eye = new Vector3(), way = new Vector3();
function watch(run: string) {
  let now: Catch | null = null, was = false, slackFrom = 0, steps = 0, speed = 0;
  return (p: Player) => {
    if (p.rope && left) whole.push((Bun.nanoseconds() - left) / 1e6);
    steps++;
    const t = steps * STEP;
    const rope = p.rope;
    if (p.events.some((e) => e.kind === "hook") && rope) {
      eye.copy(p.position); eye.y += EYE;
      way.copy(rope.point).sub(eye).normalize();
      now = { run, at: t, kind: rope.run ? "line" : rope.mover ? "mover" : rope.float ? "float" : "beam", length: rope.length, target: rope.target, closing: p.velocity.dot(way), bite: rope.arrives, taut: null, slack: 0, jerk: 0, held: 0, blocked: 0, first: "", again: [], bends: 0, out: 0 };
      catches.push(now); was = false; slackFrom = t;
    }
    if (now && !rope && p.events.some((e) => e.kind === "release")) { now.out = p.velocity.length(); now = null; }
    if (rope && now) {
      now.bends = Math.max(now.bends, rope.bends.length);
      now.held += STEP;
      eye.copy(p.position); eye.y += EYE;
      const far = way.copy(rope.point).sub(eye).length();
      const pivot = rope.bends.at(-1)?.point ?? rope.point;
      const free = way.copy(pivot).sub(eye).length();
      way.divideScalar(free);
      if (rope.age >= rope.arrives) now.slack = Math.max(now.slack, rope.length - far);
      const hit = { box: -1 };
      // The last 1.5 m belong to what the hook holds, as in findTarget.
      const clear = rope.bends.length ? free - 0.1 : far - 1.5;
      const d = clear > 0 ? raycast(eye, way, clear, hit) : 9e9;
      if (d < clear) { now.blocked += STEP; now.first ||= `${solids[hit.box].surface}#${hit.box} t=${t.toFixed(2)}`; }
      if (p.events.some((e) => e.kind === "taut")) {
        if (now.taut === null) { now.taut = rope.age; now.jerk = speed - p.velocity.length(); }
        else now.again.push(+(t - slackFrom).toFixed(2));
      }
      if (was && !rope.taut) slackFrom = t;
      was = rope.taut;
    }
    speed = p.velocity.length();
    left = Bun.nanoseconds();
  };
}
if (import.meta.main) {
  const folder = process.argv[2];
  const part = process.env.PART;
  if (part !== "tours") for (const name of readdirSync(folder)) {
    const file = Bun.file(`${folder}/${name}/replay.json`);
    if (await file.exists()) try { {
      const recording = await file.json();
      // Older reports know other buoys. Pim follows the recorded keys through the city of today, so a replay may leave the recorded path.
      recording.start = { ...JSON.parse(JSON.stringify(createPlayer())), ...recording.start, buoys: createBuoys(), rope: null };
      replay(recording, watch(name));
    } } catch (e) { console.log(name, String(e).slice(0, 80)); }
  }
  const reports = catches.length;
  if (part !== "reports") for (const [name, { start, length, createBot: make }] of [["route", { start: undefined, length: 45, createBot }] as const, ...Object.entries(TOURS)]) {
    const p = createPlayer(start && new Vector3(...start)); moveSolids(0);
    const bot = make(), see = watch(name);
    while (p.time < length) { step(p, bot(p)); see(p); }
  }
  console.log("wrap", TRY.wrap, "snug", TRY.snug, "hold", TRY.hold, "stats", JSON.stringify(stats), "mean ns", stats.ns / stats.calls);
  const sorted = whole.toSorted((a, b) => a - b);
  console.log("steps on the line", sorted.length, "ms median", sorted[sorted.length >> 1], "mean", whole.reduce((a, b) => a + b, 0) / whole.length, "p99", sorted[Math.floor(sorted.length * 0.99)]);
  const f = (n: number) => n.toFixed(2);
  for (const c of catches) console.log([c.run, f(c.at), c.kind, `len ${f(c.length)}→${f(c.target)}`, `closing ${f(c.closing)}`, `bite ${f(c.bite)}`, `taut ${c.taut === null ? "never" : f(c.taut)}`, `slack ${f(c.slack)}`, `lost ${f(c.jerk)}`, `held ${f(c.held)}`, `blocked ${f(c.blocked)}`, `bends ${c.bends}`, `out ${f(c.out)}`, c.first, c.again.length ? `again ${c.again}` : ""].join("  "));
  for (const [label, list] of [["reports", catches.slice(0, reports)], ["tours", catches.slice(reports)]] as const) {
    const fixed = list.filter((c) => c.kind === "beam");
    const late = fixed.filter((c) => (c.taut ?? c.held) - c.bite > 0.1);
    console.log(`${label}: ${list.length} catches, ${fixed.length} on still things. Taut >0.1 s after the bite: ${late.length}, >0.3 s: ${fixed.filter((c) => (c.taut ?? c.held) - c.bite > 0.3).length}, never: ${fixed.filter((c) => c.taut === null).length}, target = catch length: ${fixed.filter((c) => c.target >= c.length - 0.01).length}. Blocked at some point: ${list.filter((c) => c.blocked > 0).length}, blocked/held s: ${f(list.reduce((a, c) => a + c.blocked, 0))}/${f(list.reduce((a, c) => a + c.held, 0))}`);
  }
}
