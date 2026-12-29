import { EYE, STEP, createPlayer } from "../../game/movement/player";
import { createBuoys } from "../../game/world/floats";
import { replay } from "../../game/replay";
import { solids } from "../../game/world/solids";
import { Vector3 } from "three";
// THROWAWAY: one catch step by step.   [WRAP=1] [SNUG=1] bun spikes/rope/trace.ts <report> <from> <to>
const [name, a, b] = [process.argv[2], +process.argv[3], +process.argv[4]];
const r = await Bun.file(`/Users/sander/Projects/blend/reports/seen/${name}/replay.json`).json();
const report = await Bun.file(`/Users/sander/Projects/blend/reports/seen/${name}/report.json`).json();
r.start = { ...JSON.parse(JSON.stringify(createPlayer())), ...r.start, buoys: createBuoys(), rope: null };
let n = 0; const e = new Vector3();
const end = replay(r, (p) => { const t = ++n * STEP; if (t < a || t > b) return;
  const ev = p.events.map((x) => x.kind).filter((k) => k !== "step");
  if (n % 6 && !ev.length) return;
  const far = p.rope ? e.copy(p.position).setY(p.position.y + EYE).distanceTo(p.rope.point) : 0;
  console.log(t.toFixed(3), p.position.toArray().map((v) => v.toFixed(1)).join(" "), "v", p.velocity.toArray().map((v) => v.toFixed(1)).join(" "), p.velocity.length().toFixed(1), p.rope ? `far ${far.toFixed(2)} length ${p.rope.length.toFixed(2)} target ${p.rope.target.toFixed(2)} ${p.rope.taut ? "TAUT" : "loose"} bends ${p.rope.bends.length} ${p.rope.bends.map((b) => `${solids[b.box].surface}#${b.box}`)} free ${(p.rope.length - p.rope.laid).toFixed(1)}` : p.grounded ? "ground" : "air", ev.join());
});
console.log("end", end.position.toArray(), "reported", report.player.position);
