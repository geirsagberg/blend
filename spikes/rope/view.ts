// THROWAWAY: for every catch that passes through something, how far from the middle of the view that spot and the hook are, in degrees.
import { readdirSync } from "node:fs";
import { Vector3 } from "three";
import { replay } from "../../game/replay";
import { EYE, STEP, createPlayer, lookDirection } from "../../game/movement/player";
import { raycast } from "../../game/movement/solid";
import { createBuoys } from "../../game/world/floats";
import { solids } from "../../game/world/solids";
const folder = process.argv[2];
for (const name of process.argv.slice(3)) {
  const r = await Bun.file(`${folder}/${name}/replay.json`).json();
  r.start = { ...JSON.parse(JSON.stringify(createPlayer())), ...r.start, buoys: createBuoys(), rope: null };
  let n = 0, seen = 0, line = ""; const eye = new Vector3(), way = new Vector3();
  const flush = () => { if (line) console.log(name, line, `${seen} steps`); line = ""; seen = 0; };
  replay(r, (p) => {
    n++;
    if (!p.rope || p.rope.run) return flush();
    eye.copy(p.position).setY(p.position.y + EYE);
    const far = way.copy(p.rope.point).sub(eye).length(); way.divideScalar(far);
    const hit = { box: -1 }, d = raycast(eye, way, far - 1.5, hit);
    if (d >= far - 1.5) return;
    const off = way.angleTo(lookDirection(p.yaw, p.pitch)) * 57.3;
    if (off < 45) seen++;
    if (!line) line = `t ${(n * STEP).toFixed(2)} ${solids[hit.box].surface} at ${d.toFixed(1)} of ${far.toFixed(1)} m, off ${off.toFixed(0)}°, pitch ${(p.pitch * 57.3).toFixed(0)}, in view:`;
  });
  flush();
}
