// How the head carries the view. It bobs, dips and leans, and never turns away from where the player looks.
import { MathUtils, Vector3 } from "three";
import { ladders } from "../world/ladders";
import { ladderStance, ladderTuck } from "./ladder";
import { EYE, type Player } from "./player";
import { leadsTo } from "./wrap";

/** A damped spring that settles on a target. */
export class Spring {
  velocity = 0;
  constructor(public value = 0, private stiffness = 120, private damping = 18) {}
  step(target: number, dt: number): number {
    // A stiff spring runs away when a slow frame is taken in one step.
    if (dt > 1 / 60) {
      this.step(target, dt / 2);
      return this.step(target, dt / 2);
    }
    this.velocity += ((target - this.value) * this.stiffness - this.velocity * this.damping) * dt;
    this.value += this.velocity * dt;
    return this.value;
  }
}

const { clamp, smoothstep, lerp } = MathUtils;
const right = new Vector3();
const flat = new Vector3();
const line = new Vector3();

export class Head {
  readonly position = new Vector3();
  roll = 0;
  /** Vertical field of view in degrees. */
  fov = 70;
  private dip = new Spring(0, 150, 17);
  private lean = new Spring(0, 60, 14);
  private zoom = new Spring(70, 40, 12);
  private crouch = new Spring(0, 900, 52);
  /** How low a climb leaves the eyes, in meters. */
  private crouched = 0;
  /** How far the eyes trail behind feet that just took a curb. */
  private trail = 0;
  private bob = 0;
  /** The speed the eyes feel. It builds quickly and settles over several strides. */
  private felt = 0;
  private lastSide = 0;

  /** Call once for every movement step. */
  step(p: Player, dt: number) {
    flat.copy(p.velocity).sub(p.ground);
    right.set(Math.cos(p.yaw), 0, -Math.sin(p.yaw));
    const pace = Math.hypot(flat.x, flat.z);
    const side = flat.dot(right);
    for (const event of p.events) {
      if (event.kind === "land") this.dip.velocity -= Math.min(6.2, 0.6 + event.impact * 0.2);
      if (event.kind === "jump") this.dip.velocity += 0.9;
      if (event.kind === "taut") this.dip.velocity -= 1.3;
      // The arms give as they take the weight. A rung on a ladder is no such catch.
      if (event.kind === "grip" && p.vault) this.dip.velocity -= 1.1;
      if (event.kind === "pylon") this.dip.velocity -= 0.35;
      if (event.kind === "curb") this.trail -= event.rise;
      if (event.kind === "respawn") this.dip.value = this.dip.velocity = this.crouched = 0;
    }
    this.trail *= Math.exp(-dt * 16);
    const dip = clamp(this.dip.step(0, dt), -0.62, 0.12);

    // Lean into turns and away from the line, as a body does.
    let lean = clamp((side - this.lastSide) / dt, -30, 30) * 0.0016 + clamp(side, -8, 8) * 0.0022;
    this.lastSide = side;
    if (p.rope?.taut) {
      // Only the way the line leads counts, not how close the bend is.
      line.copy(leadsTo(p.rope)).sub(p.position).y -= EYE;
      line.setLength(p.rope.length);
      lean += clamp(Math.atan2(line.dot(right), Math.max(4, line.y)), -0.9, 0.9) * 0.34;
    }
    if (p.vault && !p.vault.over) lean += 0.012;
    if (p.vault?.over) lean += 0.07;

    // In a climb Pim hangs low from the hands, steps onto the ledge in a crouch and rises out of it on the way.
    const v = p.vault;
    const climbing = v && v.grip > 0;
    this.crouched = climbing ? 0.2 * smoothstep(v.time, 0, v.grip) + 0.2 * clamp((v.time - v.grip) / (v.length - v.grip), 0, 1) : this.crouched * Math.exp(-dt * 8);
    // The body stays low over an obstacle, within reach of the hand on it.
    const tuck = v && !climbing ? (v.over ? 1 : 0.2) * Math.sin(Math.min(1, v.time / v.length) ** 0.75 * Math.PI)
      : p.climb ? ladderTuck(p.climb, ladders[p.climb.ladder]) * ladderStance(p.climb) : 0;
    this.bob += ((p.grounded ? smoothstep(pace, 1, 9) : 0) - this.bob) * Math.min(1, dt * 9);
    const beat = p.stride * Math.PI;
    const speed = p.velocity.length();
    const felt = p.car >= 0 ? pace : speed;
    this.felt += (felt - this.felt) * (1 - Math.exp(-dt * (felt > this.felt ? 14 : 1.5)));
    const rush = smoothstep(speed, 24, 46) * (p.car >= 0 ? 0 : 1);
    const shake = Math.sin(p.time * 61) * Math.sin(p.time * 37) * rush * 0.012;

    this.position.copy(p.position);
    this.position.y += EYE + dip + this.trail - this.crouch.step(Math.max(tuck, this.crouched), dt) + shake + (Math.abs(Math.sin(beat)) - 0.6) * 0.055 * this.bob;
    this.position.addScaledVector(right, Math.sin(beat) * 0.028 * this.bob);
    this.roll = -clamp(this.lean.step(lean, dt), -0.24, 0.24) + Math.sin(beat) * 0.0045 * this.bob;
    this.fov = this.zoom.step(lerp(70, 88, smoothstep(this.felt, 8, 42)) + 10 * smoothstep(this.felt, 42, 60), dt);
  }
}
