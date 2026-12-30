// Plays a recording from a report again, step for step.
//   bun run replay reports/<report>
import { Vector3 } from "three";
import type { WeatherName } from "./look/weather";
import { createSky, press } from "./movement/forecast";
import { type Player, STEP, step } from "./movement/player";
import { findSolids } from "./recorded-solids";
import type { Recording } from "./report";
import { moveSolids } from "./world/solids";

const revive = (_: string, value: any) => (typeof value?.x === "number" && typeof value.z === "number" ? new Vector3(value.x, value.y, value.z) : value);

/** `each` sees the player after every step. A recording that says nothing about the weather keeps `weather`. Returns the player at the end. */
export function replay({ start, solids, inputs }: Recording, each = (_: Player) => {}, weather: WeatherName = "afternoon") {
  const player: Player = JSON.parse(JSON.stringify(start), revive);
  player.sky ??= createSky(weather);
  if (player.vault) player.vault.turned ??= 0;
  moveSolids(player.time, player.sky.aim);
  findSolids(player, solids);
  for (const input of inputs) {
    if (typeof input === "string") {
      press(player.sky, input);
      continue;
    }
    const [steps, x, y, yaw, pitch, jump, hook, crouch] = input;
    for (let i = 0; i < steps; i++) {
      step(player, { move: { x, y }, yaw, pitch, jump, hook, crouch });
      each(player);
    }
  }
  return player;
}

if (import.meta.main) {
  const recording: Recording = await Bun.file(`${process.argv[2]}/replay.json`).json();
  const { weather } = await Bun.file(`${process.argv[2]}/report.json`).json();
  const events: string[] = [];
  let steps = 0;
  replay(recording, (p) => {
    events.push(...p.events.map(({ kind }) => kind).filter((kind) => kind !== "step"));
    if (++steps % 30) return;
    const state = p.vault ? "vault" : p.rope ? "line" : p.grounded ? `on ${p.surface}` : "air";
    console.log(`${(steps * STEP).toFixed(2)} s  ${p.position.toArray().map((v) => v.toFixed(2)).join(" ")}  ${p.velocity.length().toFixed(1)} m/s  ${state}  ${events.splice(0).join(" ")}`);
  }, weather.to);
}
