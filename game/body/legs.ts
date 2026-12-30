// Pim's body below the arms: a trunk that hangs from the head, and feet that land, hold the ground and push off.
import * as THREE from "three";
import type { Head } from "../movement/camera";
import { ladderStance, ladderTuck, rungStep } from "../movement/ladder";
import { EYE, type Player, lookDirection } from "../movement/player";
import { ladders, rungAt } from "../world/ladders";
import { Rig, bendLimb } from "./arms";

const { clamp, lerp, smoothstep } = THREE.MathUtils;
const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const UP = v3(0, 1, 0);

// The joints of `build_body` in models/pim.py.
const ANKLE = 0.08;
const KNEE = 0.48;
const HIP = 0.9;
const HIP_X = 0.085;
const WAIST = 1.05;
const SHOULDER = 1.385;
const SHOULDER_X = 0.155;
/** From the ankle forward to the ball of the foot. */
const BALL = 0.112;
/** How far planted feet can turn away from the view, in radians. */
const TWIST = 0.48;
const THIGH = HIP - KNEE;
const SHIN = KNEE - ANKLE;

/** A foot, by the ball that carries it: across and forward from where Pim is, height, and how far the heel is lifted, in radians. */
export type Foot = { x: number; y: number; z: number; tip: number };

/** How long one step is. `run` in the movement counts strides by the same measure. */
const stepLength = (pace: number) => 1.05 + pace * 0.145;

/** One cycle starts when the ball lands on the beat. Short steps spend less of the cycle on the ground. */
export function gait(phase: number, pace: number, side = 1, across = 0, ahead = 1): Foot & { down: boolean } {
  const effort = smoothstep(pace, 1, 8);
  const sprint = Math.max(0, ahead) ** 2;
  const back = Math.max(0, -ahead);
  const lateral = Math.abs(across);
  const cycle = 2 * stepLength(pace);
  const span = lerp(0.45 + 0.29 * sprint, 0.255, lateral) * lerp(0.78, 1, effort);
  const held = span / cycle;
  const down = phase < held;
  const stance = Math.min(1, phase / held);
  const swing = Math.max(0, (phase - held) / (1 - held));
  const lift = Math.sin(Math.PI * swing);

  // In a shuffle the leading leg opens early. The trailing foot pushes off, then gathers underneath.
  const lead = side * across;
  const gather = smoothstep(swing + 0.18 * lead * lift, 0, 1);
  // Sweep back at ground speed on either side of contact, then brake in the air.
  const edge = swing < 0.5 ? -swing : 1 - swing;
  const sweep = edge * (cycle - span) * (1 - smoothstep(Math.abs(edge), 0, 0.045));
  const travel = span * (0.5 - stance + gather) + sweep;
  const wide = 0.09 + lateral * span * 0.5;
  const x = side * wide + across * travel;
  // The toe reaches back first. The heel settles under load, then the knee carries the shoe low.
  const roll = back * 0.48 * (1 - smoothstep(stance, 0, 0.65) + smoothstep(swing, 0.35, 0.92));
  const push = smoothstep(stance, 0.45, 1) * (1 - smoothstep(swing, 0.2, 0.86));
  const kick = Math.sin(Math.PI * smoothstep(swing, 0, 0.55));
  const z = -0.075 + ahead * travel - sprint * (0.135 + 0.22 * kick - 0.13 * lift) * effort - 0.045 * lead + back * (0.035 + kick * 0.085);
  const y = lift * lerp(0.42, 1, effort) * (0.105 + 0.23 * sprint + 0.09 * sprint * kick + 0.02 * lead);
  const tip = roll + push * (0.24 * lateral + 0.94 * sprint) + 0.52 * sprint * kick + 0.18 * lift;
  return { x, y, z, tip, down };
}

type Mode = "stand" | "run" | "air" | "line" | "vault" | "climb" | "ladder";

class Leg {
  readonly foot: Foot = { x: 0, y: 0, z: 0, tip: 0 };
  /** What is left of the pose before this one. It fades, so a change of pose never jumps. */
  private rest: Foot = { x: 0, y: 0, z: 0, tip: 0 };
  /** Where a standing foot is planted: how far it is turned about Pim, how far it is off its place, and how far through a small step it is. */
  readonly plant = { turn: 0, x: 0, z: 0, step: 1, from: { turn: 0, x: 0, z: 0 } };

  private planted = false;
  turn = 0;

  constructor(readonly side: 1 | -1) {}

  /** A planted shoe stays on its spot even while Pim accelerates or turns. The offset unwinds in flight. */
  run(want: Foot & { down: boolean }, moved: THREE.Vector3, turned: number, twist: number, changed: boolean, dt: number) {
    const { foot, side } = this;
    const [c, s] = [Math.cos(turned), Math.sin(turned)];
    const x = foot.x * c + foot.z * s - moved.x;
    const z = foot.z * c - foot.x * s - moved.z;
    const loaded = !changed && this.planted && want.down;
    // Lift early on a hard cut instead of pulling the supporting leg across the other.
    const hold = loaded && side * x > 0.055;
    if (loaded && !hold) this.rest.y = 0.045;
    this.follow(want, changed, dt);
    if (hold) {
      foot.x = x;
      foot.z = z;
      this.rest.x = x - want.x;
      this.rest.z = z - want.z;
    }
    foot.x = side * Math.max(0.055, side * foot.x);
    foot.y = Math.max(0, foot.y);
    this.turn = hold ? clamp(this.turn - turned, -TWIST, TWIST) : lerp(this.turn, twist, 1 - Math.exp(-dt * 18));
    this.planted = want.down;
  }

  follow(want: Foot, changed: boolean, dt: number) {
    const fade = Math.exp(-dt * 13);
    for (const key of ["x", "y", "z", "tip"] as const) {
      if (changed) this.rest[key] = this.foot[key] - want[key];
      this.rest[key] *= key === "y" ? fade * fade : fade;
      this.foot[key] = want[key] + this.rest[key];
    }
  }
}

/** Rotation of a limb that rests hanging down, so that it points along `down` with its hinge along `side`. */
function hang(down: THREE.Vector3, side: THREE.Vector3) {
  const y = down.clone().negate().normalize();
  const x = side.clone().addScaledVector(y, -side.dot(y)).normalize();
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, x.clone().cross(y)));
}

export class Body {
  private legs = [new Leg(1), new Leg(-1)];
  private mode: Mode = "stand";
  private previous = new THREE.Vector3();
  private direction = new THREE.Vector2();
  private lean = v3(0, 0, 0);
  private drop = 0;
  /** How fast the view turns, in radians per second. */
  private spin = 0;
  /** The pelvis turns partway into a side step and lags the feet in a standing turn. */
  private twist = 0;
  private aloft = 0;
  /** How far the hips stay over the feet when Pim looks down, from 0 standing to 1 at a run. */
  private under = 0;

  constructor(private rig: Rig, private lastYaw = 0) {}

  /** Poses the body and returns the shoulders. Everything is given in the space of the eyes. */
  update(p: Player, head: Head, eye: THREE.PerspectiveCamera, dt: number) {
    const ladder = p.climb ? ladders[p.climb.ladder] : null;
    const stance = p.climb ? ladderStance(p.climb) : 0;
    const tuck = p.climb && ladder ? ladderTuck(p.climb, ladder) : 0;
    const turnToLadder = ladder ? Math.atan2(ladder.out.x, ladder.out.z) - p.yaw : 0;
    const forward = lookDirection(p.yaw + Math.atan2(Math.sin(turnToLadder), Math.cos(turnToLadder)) * stance, 0);
    const across = v3(-forward.z, 0, forward.x);
    // The picture is drawn between two steps of the movement. The body is drawn at the same moment.
    const feet = p.position.clone().add(eye.position).sub(head.position);
    const drift = v3(p.velocity.x - p.ground.x, 0, p.velocity.z - p.ground.z);
    const pace = drift.length();
    const mode: Mode = p.vault ? (p.vault.rise > 1.4 ? "climb" : "vault") : ladder ? "ladder" : p.rope ? "line" : !p.grounded ? "air" : pace > 0.9 ? "run" : "stand";
    const changed = mode !== this.mode;
    const settle = 1 - Math.exp(-dt * 9);

    // ---------------------------------------------------------------- feet
    const turned = Math.atan2(Math.sin(p.yaw - this.lastYaw), Math.cos(p.yaw - this.lastYaw));
    this.lastYaw = p.yaw;
    this.spin += (turned / dt - this.spin) * (1 - Math.exp(-dt * 30));
    this.aloft = mode === "air" ? this.aloft + dt : 0;
    const moved = feet.clone().sub(this.previous).addScaledVector(p.ground, -dt);
    this.previous.copy(feet);
    if (mode === "run") {
      // Blend components so a reversal goes through neutral, never around the long way.
      this.direction.lerp(new THREE.Vector2(drift.dot(across), drift.dot(forward)).divideScalar(pace), changed ? 1 : 1 - Math.exp(-dt * 14));
      const travel = v3(moved.dot(across), 0, moved.dot(forward));
      for (const leg of this.legs) {
        const phase = ((p.stride + (leg.side > 0 ? 0 : 1)) % 2) / 2;
        const { x, y } = this.direction;
        leg.run(gait(phase, pace, leg.side, x, y), travel, turned, -0.4 * x, changed, dt);
      }
    } else {
      const wants = this.legs.map((leg) => {
        if (!ladder) return this.want(leg, mode, p, forward, across, drift, turned, changed, dt);
        const { from, to, reach } = rungStep(ladder, feet.y + 0.26, -leg.side);
        const ball = rungAt(ladder, from, v3(0, 0, 0)).lerp(rungAt(ladder, to, v3(0, 0, 0)), reach);
        const swing = Math.sin(reach * Math.PI);
        const side = v3(ladder.out.z, 0, -ladder.out.x);
        ball.addScaledVector(side, leg.side * 0.12).addScaledVector(ladder.out, 0.05 + 0.12 * swing).sub(feet);
        const hold = stance * (1 - smoothstep(ball.y, 0.48, 0.7));
        return { x: lerp(leg.side * 0.12, ball.dot(across), hold), y: lerp(0.09, Math.max(0, ball.y + 0.026), hold), z: lerp(0.06, ball.dot(forward), hold), tip: 0.28 + 0.35 * hold };
      });
      this.legs.forEach((leg, i) => {
        leg.follow(wants[i], changed, dt);
        leg.turn = mode === "stand" ? leg.plant.turn : leg.turn * (1 - settle);
      });
    }
    this.mode = mode;

    // ---------------------------------------------------------------- trunk
    const low = clamp(p.position.y + EYE - head.position.y, 0, 1.1);
    const down = smoothstep(-p.pitch, 0.4, 1.4);
    const effort = mode === "run" ? smoothstep(pace, 1, 9) : 0;
    const { x: lateral, y: ahead } = this.direction;
    const lean = forward.clone().multiplyScalar(ahead * (ahead > 0 ? 0.16 : 0.08)).addScaledVector(across, lateral * 0.09);
    this.lean.lerp(lean.multiplyScalar(effort), settle);
    this.drop += ((mode === "run" ? 0.056 + 0.025 * effort + 0.013 * Math.abs(lateral) : 0.022) - this.drop) * settle;
    const over = p.vault ? Math.sin(Math.PI * clamp(p.vault.time / p.vault.length, 0, 1)) : 0;
    const spine = UP.clone().add(this.lean).addScaledVector(forward, low * (mode === "vault" ? 2 : 0.75) + 0.95 * tuck * stance);
    // Vaulting, Pim drops the left shoulder over the planted hand. Climbing, the hips stay clear of the wall so the knees have room.
    if (mode === "vault") spine.addScaledVector(across, -0.75 * over);
    if (mode === "climb") spine.addScaledVector(forward, 0.35 * over);
    spine.normalize();
    const drop = this.drop + (mode === "vault" ? 0.082 * over : 0);
    // Looking down bends the neck, which carries the eyes ahead of the chest. The collar stays behind the eyes when Pim leans.
    const back = 0.14 * down;
    const chestAt = eye.position.clone().addScaledVector(forward, -0.1 - back).addScaledVector(UP, SHOULDER - EYE - drop).addScaledVector(v3(spine.x, 0, spine.z), -0.13);
    if (ladder) chestAt.lerp(feet.clone().addScaledVector(forward, 0.09 + ladder.lean * (SHOULDER - 1.85 * tuck)).addScaledVector(UP, SHOULDER - drop - tuck), stance);
    const sway = mode === "run" ? Math.sin(p.stride * Math.PI) * effort : 0;
    // At a run only the chest makes room, and the hips lean along with it, so that the legs can swing behind them.
    // Slower, they hang under the chest, which leaves the shoes in view.
    this.under += (effort - this.under) * (1 - Math.exp(-dt * 5));
    const hips = chestAt.clone().addScaledVector(spine, HIP - SHOULDER).addScaledVector(forward, back * this.under).addScaledVector(this.lean, 0.33);
    // Lifted thighs roll the pelvis back under Pim.
    const lifted = this.legs.reduce((sum, { foot }) => sum + clamp(foot.y - 0.1, 0, 0.6) * clamp(foot.z + 0.3, 0, 0.7), 0);
    const upright = (tilt: number, twist: number) => {
      const ahead = forward.clone().applyAxisAngle(UP, twist);
      const side = across.clone().applyAxisAngle(UP, twist);
      return hang(spine.clone().addScaledVector(ahead, tilt).negate(), side);
    };
    const chest = upright(0.1 + 0.16 * down, sway * 0.09);
    const hipTurn = mode === "stand" ? (this.legs[0].plant.turn + this.legs[1].plant.turn) * 0.25 : mode === "run" ? -0.52 * lateral : 0;
    this.twist += (hipTurn - this.twist) * settle;
    const pelvis = upright(-0.05 - lifted * 0.7, this.twist - sway * 0.12);

    const toView = eye.quaternion.clone().invert();
    const put = (bone: string, at: THREE.Vector3, turn: THREE.Quaternion) => this.rig.place(bone, eye.worldToLocal(at.clone()), toView.clone().multiply(turn));
    put("chest", chestAt, chest);
    put("waist", hips.clone().lerp(chestAt, (WAIST - HIP) / (SHOULDER - HIP)).addScaledVector(forward, 0.012), chest.clone().slerp(pelvis, 0.5));
    put("hips", hips, pelvis);

    // ---------------------------------------------------------------- legs
    for (const { side, foot, turn } of this.legs) {
      const tag = side > 0 ? "r" : "l";
      const toe = forward.clone().applyAxisAngle(UP, turn - side * 0.105);
      const beside = across.clone().applyAxisAngle(UP, turn - side * 0.105);
      const ball = feet.clone().addScaledVector(across, foot.x).addScaledVector(forward, foot.z).addScaledVector(UP, foot.y);
      const sole = hang(UP.clone().negate(), beside).premultiply(new THREE.Quaternion().setFromAxisAngle(beside, -foot.tip));
      const ankle = ball.clone().add(v3(0, ANKLE, BALL).applyQuaternion(sole));
      const hip = v3(side * HIP_X, 0, 0).applyQuaternion(pelvis).add(hips);
      const pole = toe.clone().addScaledVector(across, side * 0.07).addScaledVector(UP, mode === "climb" ? 0.9 : 0.12);
      if (mode === "vault") {
        // Trailing knees point the way the belly does. Over the obstacle they pass Pim on the right, and they end up in front.
        const through = smoothstep(p.vault!.time / p.vault!.length, side > 0 ? 0.35 : 0.6, side > 0 ? 0.85 : 0.98);
        const belly = v3(0, 0, -1).applyQuaternion(pelvis);
        pole.addScaledVector(UP, 0.5).lerp(belly, 1 - through).addScaledVector(across, 1.6 * Math.max(Math.sin(Math.PI * through), over));
        pole.y = Math.max(pole.y, (2 * p.vault!.time) / p.vault!.length - 1) + 0.55 * over;
      }
      const knee = bendLimb(hip, ankle, pole, THIGH, SHIN, (THIGH + SHIN) * 0.998);
      const hinge = pelvisSide(pelvis, beside);
      const upper = hang(knee.clone().sub(hip), hinge);
      const lower = hang(ankle.clone().sub(knee), hinge.clone().lerp(beside, 0.6).normalize());
      const bent = Math.acos(clamp(knee.clone().sub(hip).normalize().dot(ankle.clone().sub(knee).normalize()), -1, 1));
      put(`thigh_${tag}`, hip, upper);
      put(`groin_${tag}`, hip, pelvis.clone().slerp(upper, 0.5));
      put(`shin_${tag}`, knee, lower);
      // The kneecap keeps its bulk when the knee folds.
      const cap = knee.clone().sub(hip).normalize().sub(ankle.clone().sub(knee).normalize());
      put(`knee_${tag}`, knee.clone().addScaledVector(cap, 0.012 * smoothstep(bent, 0.3, 2)), upper.clone().slerp(lower, 0.5));
      put(`foot_${tag}`, ankle, sole);
      // Toes stay flat while they push, and hang a little in the air.
      const tip = foot.tip * smoothstep(foot.y, 0.01, 0.1);
      const bend = new THREE.Quaternion().setFromAxisAngle(beside, -tip).multiply(hang(UP.clone().negate(), beside));
      put(`toe_${tag}`, ankle.clone().add(v3(0, -ANKLE, -BALL).applyQuaternion(sole)).addScaledVector(UP, 0.012), bend);
    }
    const shoulder = (side: number) => {
      const joint = v3(side * SHOULDER_X, 0, 0).applyQuaternion(chest).add(chestAt);
      // Reach down from the shoulder blade without taking the collar past the eyes.
      if (mode === "vault" && side < 0) joint.addScaledVector(UP, -0.065 * over).addScaledVector(forward, 0.07 * over);
      return eye.worldToLocal(joint);
    };
    return { right: shoulder(1), left: shoulder(-1), down, drop, ahead, lateral };
  }

  private want(leg: Leg, mode: Exclude<Mode, "run">, p: Player, forward: THREE.Vector3, across: THREE.Vector3, drift: THREE.Vector3, turned: number, changed: boolean, dt: number): Foot {
    const { side, plant, foot } = leg;
    if (mode === "stand") {
      const home = { x: side * 0.125, z: -0.02 + side * 0.035 };
      if (changed) Object.assign(plant, { turn: leg.turn, x: foot.x - home.x, z: foot.z - home.z, step: 1 });
      // The view turns above feet that stay where they are, until the hips can twist no further and the feet pivot along.
      const [c, s] = [Math.cos(turned), Math.sin(turned)];
      for (const at of [plant, plant.from]) {
        const x = at.x - drift.dot(across) * dt;
        const z = at.z - drift.dot(forward) * dt;
        [at.x, at.z] = [x * c + z * s, z * c - x * s];
        at.turn = clamp(at.turn - turned, -TWIST, TWIST);
      }
      const other = this.legs.find((l) => l !== leg)!.plant;
      // A foot that has been left behind takes a small step, one at a time. The foot on the side Pim turns to goes first.
      const astray = Math.hypot(plant.x, plant.z) > 0.1;
      const behind = Math.abs(plant.turn) > 0.45 && (other.step < 1 || side === Math.sign(plant.turn));
      const apart = Math.abs(plant.turn - other.turn) > 0.3 && Math.abs(plant.turn) > Math.abs(other.turn);
      if (plant.step >= 1 && (other.step >= 1 || other.step > 0.75) && (astray || ((behind || apart) && Math.abs(this.spin) < 5))) Object.assign(plant, { step: 0, from: { turn: plant.turn, x: plant.x, z: plant.z } });
      if (plant.step < 1) {
        plant.step = Math.min(1, plant.step + dt * (5 + Math.abs(this.spin) * 0.6));
        const k = smoothstep(plant.step, 0, 1);
        // It lands a little ahead of the turn.
        plant.turn = lerp(plant.from.turn, clamp(this.spin * 0.1, -0.35, 0.35), k);
        plant.x = lerp(plant.from.x, 0, k);
        plant.z = lerp(plant.from.z, 0, k);
      }
      const [tc, ts] = [Math.cos(plant.turn), Math.sin(plant.turn)];
      const lift = Math.sin(plant.step * Math.PI);
      return { x: home.x * tc - home.z * ts + plant.x, z: home.z * tc + home.x * ts + plant.z, y: 0.04 * lift, tip: 0.3 * lift };
    }
    if (mode === "line") {
      const rise = smoothstep(p.velocity.y, -16, 16);
      return { x: side * 0.075, y: 0.1 + 0.05 * side, z: lerp(0.3, -0.42, rise) + side * 0.08, tip: lerp(0.45, 1.1, rise) };
    }
    if (mode === "vault") {
      const s = clamp(p.vault!.time / p.vault!.length, 0, 1);
      // The legs trail to the right of the planted hand. The right one swings through first, the left one tucks in after it, and both reach for the ground.
      const over = Math.sin(Math.PI * s);
      const lead = side > 0 ? smoothstep(s, 0.4, 1) : smoothstep(s, 0.55, 1.1);
      return { x: side * 0.09 + (side > 0 ? 0.3 : 0.26) * over * (1 - 0.6 * lead), y: (side > 0 ? 0.43 : 0.39) * over, z: lerp(-1.25, side > 0 ? 0.3 : 0.1, lead), tip: lerp(1.35, 0.1, lead) };
    }
    if (mode === "climb") {
      const v = p.vault!;
      const top = v.from.y + v.rise - p.position.y;
      const edge = v.edge - p.position.clone().sub(v.from).dot(v.direction);
      // The toes push against the wall, then the right foot comes up onto the ledge and the left follows.
      const up = 1 - smoothstep(top, side > 0 ? 0.25 : 0.05, side > 0 ? 0.65 : 0.4);
      return { x: side * lerp(0.13, 0.1, up), y: lerp(side > 0 ? 0.3 : 0.06, Math.max(0, top), up) + 0.1 * Math.sin(up * Math.PI), z: lerp(clamp(edge - 0.05, -0.25, 0.3), side > 0 ? 0.16 : -0.06, up), tip: lerp(0.55, 0, up) };
    }
    // One knee leads through the air. The feet come together under Pim before they land.
    const drop = smoothstep(-p.velocity.y, -5, 7);
    const lead = (1 - drop) * (1 - 0.4 * smoothstep(this.aloft, 0.2, 1.2));
    const tread = 0.09 * Math.sin(this.aloft * 4) * smoothstep(this.aloft, 0.1, 0.6);
    return {
      x: side * 0.085,
      y: lerp(0.03, side > 0 ? 0.36 : 0.16, lead) + 0.3 * Math.max(0, side * tread),
      z: lerp(side > 0 ? 0.14 : -0.05, side > 0 ? 0.24 : -0.52, lead) + side * tread,
      tip: lerp(0.2, side > 0 ? 0.35 : 1.25, lead),
    };
  }
}

/** The hinge of a hip: mostly across the pelvis, and partly across the foot. */
const pelvisSide = (pelvis: THREE.Quaternion, beside: THREE.Vector3) => v3(1, 0, 0).applyQuaternion(pelvis).lerp(beside, 0.35).normalize();
