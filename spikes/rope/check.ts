// THROWAWAY: when what happens in the clip.
import { Vector3 } from "three";
import { STEP, EYE, createPlayer, step } from "../../game/movement/player";
import { raycast } from "../../game/movement/solid";
import { rope } from "./tour";
const p = createPlayer(new Vector3(...rope.start)), bot = rope.createBot(), eye = new Vector3(), way = new Vector3();
let n = 0, through = false, v = 0;
while (p.time < rope.length) {
  step(p, bot(p)); const t = (++n * STEP).toFixed(2);
  for (const e of p.events) if (e.kind !== "step") console.log(t, e.kind, `${v.toFixed(1)} → ${p.velocity.length().toFixed(1)} m/s`);
  v = p.velocity.length();
  let now = false;
  if (p.rope) { eye.copy(p.position).setY(p.position.y + EYE); const far = way.copy(p.rope.point).sub(eye).length(); way.divideScalar(far); now = raycast(eye, way, far - 1.5) < far - 1.5; }
  if (now !== through) console.log(t, now ? "line goes through something" : "line clear"); through = now;
}
console.log("length", rope.length);
