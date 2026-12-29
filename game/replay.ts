// Plays a recording from a report again, step for step.
//   bun run replay reports/<report>
import { Vector3 } from "three";
import { type Player, STEP, step } from "./movement/player";
import type { Recording } from "./report";
import { moveSolids } from "./world/solids";

const revive = (_: string, value: any) => (typeof value?.x === "number" && typeof value.z === "number" ? new Vector3(value.x, value.y, value.z) : value);

/** `each` sees the player after every step. Returns the player at the end. */
export function replay({ start, inputs }: Recording, each = (_: Player) => {}) {
  const player: Player = JSON.parse(JSON.stringify(start), revive);
  moveSolids(player.time);
  for (const [steps, x, y, yaw, pitch, jump, hook, snug, wrap] of inputs)
    for (let i = 0; i < steps; i++) {
      step(player, { move: { x, y }, yaw, pitch, jump, hook, snug, wrap });
      each(player);
    }
  return player;
}

if (import.meta.main) {
  const recording: Recording = await Bun.file(`${process.argv[2]}/replay.json`).json();
  const events: string[] = [];
  let steps = 0;
  replay(recording, (p) => {
    events.push(...p.events.map(({ kind }) => kind).filter((kind) => kind !== "step"));
    if (++steps % 30) return;
    const state = p.vault ? "vault" : p.rope ? "line" : p.grounded ? `on ${p.surface}` : "air";
    console.log(`${(steps * STEP).toFixed(2)} s  ${p.position.toArray().map((v) => v.toFixed(2)).join(" ")}  ${p.velocity.length().toFixed(1)} m/s  ${state}  ${events.splice(0).join(" ")}`);
  });
}
