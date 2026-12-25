// Pim's body below the arms: a trunk that hangs from the head, and feet that land, hold the ground and push off.
import * as THREE from "three";
import type { Head } from "../movement/camera";
import { EYE, type Player, lookDirection } from "../movement/player";
import { Rig, aim, bendLimb } from "./arms";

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
/** How far standing feet stay turned away from the view, in radians. */
const TWIST = 0.7;
const THIGH = HIP - KNEE;
const SHIN = KNEE - ANKLE;

/** A foot, by the ball that carries it: across and forward from where Pim is, height, and how far the heel is lifted, in radians. */
export type Foot = { x: number; y: number; z: number; tip: number };

/** How long one step is. `run` in the movement counts strides by the same measure. */
const stepLength = (pace: number) => 1.05 + pace * 0.145;
const LANDS = 0.24;
const LEAVES = -0.5;
// The way forward through the air: share of the time, z, height, heel.
const SWING = [
  [0, LEAVES, 0, 0.95],
  [0.24, -0.64, 0.34, 1.5],
  [0.55, -0.12, 0.36, 0.75],
  [0.8, 0.3, 0.2, 0.1],
  [1, LANDS, 0, 0],
];

/** Where a running foot is. `phase` goes from 0, as it lands, to 1, as it lands again. On the ground it moves back exactly as fast as Pim moves forward. */
export function gait(phase: number, pace: number): Omit<Foot, "x"> & { down: boolean } {
  const cycle = 2 * stepLength(pace);
  const effort = smoothstep(pace, 0, 7);
  const reach = lerp(0.45, 1, effort);
  const [lands, leaves] = [LANDS * reach, LEAVES * reach];
  const held = (lands - leaves) / cycle;
  if (phase < held) return { z: lands - phase * cycle, y: 0, tip: 0.95 * smoothstep(phase / held, 0.45, 1), down: true };
  const s = (phase - held) / (1 - held);
  const i = SWING.findIndex(([at]) => s < at) - 1;
  const at = (k: number, c: number) => SWING[clamp(k, 0, SWING.length - 1)][c];
  const t = (s - at(i, 0)) / (at(i + 1, 0) - at(i, 0));
  const curve = (c: number) => {
    const [p, q, r, u] = [at(i - 1, c), at(i, c), at(i + 1, c), at(i + 2, c)];
    return q + 0.5 * t * (r - p + t * (2 * p - 5 * q + 4 * r - u + t * (3 * (q - r) + u - p)));
  };
  return { z: curve(1) * reach, y: Math.max(0, curve(2)) * lerp(0.3, 1, effort), tip: curve(3), down: false };
}

type Mode = "stand" | "run" | "air" | "line" | "vault" | "climb";

class Leg {
  readonly foot: Foot = { x: 0, y: 0, z: 0, tip: 0 };
  /** What is left of the pose before this one. It fades, so a change of pose never jumps. */
  private rest: Foot = { x: 0, y: 0, z: 0, tip: 0 };
  /** Where a standing foot is planted: how far it is turned about Pim, how far it is off its place, and how far through a small step it is. */
  readonly plant = { turn: 0, x: 0, z: 0, step: 1, from: { turn: 0, x: 0, z: 0 } };

  constructor(readonly side: 1 | -1) {}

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
  private lastYaw = 0;
  /** The way Pim runs, against where Pim looks: 0 is ahead. */
  private heading = 0;
  private lean = v3(0, 0, 0);
  private drop = 0;
  /** How fast the view turns, in radians per second. */
  private spin = 0;
  /** How far standing hips stay behind with the feet when the view turns. */
  private twist = 0;
  private aloft = 0;

  constructor(private rig: Rig) {}

  /** Poses the body and returns the shoulders. Everything is given in the space of the eyes. */
  update(p: Player, head: Head, eye: THREE.PerspectiveCamera, dt: number) {
    const forward = lookDirection(p.yaw, 0);
    const across = v3(-forward.z, 0, forward.x);
    // The picture is drawn between two steps of the movement. The body is drawn at the same moment.
    const feet = p.position.clone().add(eye.position).sub(head.position);
    const drift = v3(p.velocity.x - p.ground.x, 0, p.velocity.z - p.ground.z);
    const pace = drift.length();
    const mode: Mode = p.vault ? (p.vault.rise > 1.4 ? "climb" : "vault") : p.rope ? "line" : !p.grounded ? "air" : pace > 0.9 ? "run" : "stand";
    const changed = mode !== this.mode;
    const settle = 1 - Math.exp(-dt * 9);

    // ---------------------------------------------------------------- feet
    const turned = Math.atan2(Math.sin(p.yaw - this.lastYaw), Math.cos(p.yaw - this.lastYaw));
    this.lastYaw = p.yaw;
    this.spin += (turned / dt - this.spin) * (1 - Math.exp(-dt * 30));
    this.aloft = mode === "air" ? this.aloft + dt : 0;
    if (mode === "run") {
      const heading = Math.atan2(drift.dot(across), drift.dot(forward));
      const gap = Math.atan2(Math.sin(heading - this.heading), Math.cos(heading - this.heading));
      this.heading += gap * (changed ? 1 : 1 - Math.exp(-dt * 16));
    }
    const wants = this.legs.map((leg) => this.want(leg, mode, p, pace, forward, across, drift, turned, changed, dt));
    this.legs.forEach((leg, i) => leg.follow(wants[i], changed, dt));
    this.mode = mode;

    // ---------------------------------------------------------------- trunk
    const low = clamp(p.position.y + EYE - head.position.y, 0, 1.1);
    const down = smoothstep(-p.pitch, 0.4, 1.4);
    const effort = mode === "run" ? smoothstep(pace, 1, 9) : 0;
    const along = v3(0, 0, 0).addScaledVector(forward, Math.cos(this.heading)).addScaledVector(across, Math.sin(this.heading));
    this.lean.lerp(along.multiplyScalar(0.16 * effort), settle);
    this.drop += ((mode === "run" ? 0.05 + 0.02 * effort : 0.022) - this.drop) * settle;
    const over = p.vault ? Math.sin(Math.PI * clamp(p.vault.time / p.vault.length, 0, 1)) : 0;
    const spine = UP.clone().add(this.lean).addScaledVector(forward, low * (mode === "vault" ? 2 : 0.75));
    // Vaulting, Pim drops the left shoulder over the planted hand. Climbing, the hips stay clear of the wall so the knees have room.
    if (mode === "vault") spine.addScaledVector(across, -0.75 * over);
    if (mode === "climb") spine.addScaledVector(forward, 0.35 * over);
    spine.normalize();
    const drop = this.drop + (mode === "vault" ? 0.06 * over : 0);
    // Looking down bends the neck, which carries the eyes ahead of the chest. The collar stays behind the eyes when Pim leans.
    const chestAt = eye.position.clone().addScaledVector(forward, -lerp(0.1, 0.24, down)).addScaledVector(UP, SHOULDER - EYE - drop).addScaledVector(v3(spine.x, 0, spine.z), -0.13);
    const sway = mode === "run" ? Math.sin(p.stride * Math.PI) * effort : 0;
    const hips = chestAt.clone().addScaledVector(spine, HIP - SHOULDER);
    // Lifted thighs roll the pelvis back under Pim.
    const lifted = this.legs.reduce((sum, { foot }) => sum + clamp(foot.y - 0.1, 0, 0.6) * clamp(foot.z + 0.3, 0, 0.7), 0);
    const upright = (tilt: number, twist: number) => {
      const ahead = forward.clone().applyAxisAngle(UP, twist);
      const side = across.clone().applyAxisAngle(UP, twist);
      return hang(spine.clone().addScaledVector(ahead, tilt).negate(), side);
    };
    const chest = upright(0.1 + 0.16 * down, sway * 0.09);
    this.twist += ((mode === "stand" ? (this.legs[0].plant.turn + this.legs[1].plant.turn) * 0.25 : 0) - this.twist) * settle;
    const pelvis = upright(-0.05 - lifted * 0.7, this.twist - sway * 0.12);

    const toView = eye.quaternion.clone().invert();
    const put = (bone: string, at: THREE.Vector3, turn: THREE.Quaternion) => this.rig.place(bone, eye.worldToLocal(at.clone()), toView.clone().multiply(turn));
    put("chest", chestAt, chest);
    put("waist", hips.clone().lerp(chestAt, (WAIST - HIP) / (SHOULDER - HIP)).addScaledVector(forward, 0.012), chest.clone().slerp(pelvis, 0.5));
    put("hips", hips, pelvis);

    // ---------------------------------------------------------------- legs
    for (const { side, foot, plant } of this.legs) {
      const tag = side > 0 ? "r" : "l";
      const turn = mode === "stand" ? plant.turn : 0;
      const toe = forward.clone().applyAxisAngle(UP, turn - side * 0.16);
      const beside = across.clone().applyAxisAngle(UP, turn - side * 0.16);
      const ball = feet.clone().addScaledVector(across, foot.x).addScaledVector(forward, foot.z).addScaledVector(UP, foot.y);
      const sole = hang(UP.clone().negate(), beside).premultiply(new THREE.Quaternion().setFromAxisAngle(beside, -foot.tip));
      const ankle = ball.clone().add(v3(0, ANKLE, BALL).applyQuaternion(sole));
      const hip = v3(side * HIP_X, 0, 0).applyQuaternion(pelvis).add(hips);
      const asked = ankle.clone();
      const pole = toe.clone().addScaledVector(across, side * 0.07).addScaledVector(UP, mode === "climb" ? 0.9 : 0.12);
      if (mode === "vault") {
        // Trailing knees point the way the belly does. Over the obstacle they pass Pim on the right, and they end up in front.
        const through = smoothstep(p.vault!.time / p.vault!.length, side > 0 ? 0.35 : 0.6, side > 0 ? 0.85 : 0.98);
        const belly = v3(0, 0, -1).applyQuaternion(pelvis);
        pole.addScaledVector(UP, 0.5).lerp(belly, 1 - through).addScaledVector(across, 1.6 * Math.max(Math.sin(Math.PI * through), over));
        pole.y = Math.max(pole.y, (2 * p.vault!.time) / p.vault!.length - 1);
      }
      const knee = bendLimb(hip, ankle, pole, THIGH, SHIN, (THIGH + SHIN) * 0.998);
      // A leg that cannot reach takes the foot with it.
      ball.add(ankle).sub(asked);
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
      const flat = foot.tip * (1 - smoothstep(foot.y, 0.02, 0.12)) * 0.8;
      const bend = new THREE.Quaternion().setFromAxisAngle(beside, -flat).multiply(hang(UP.clone().negate(), beside));
      put(`toe_${tag}`, ankle.clone().add(v3(0, 0.012 - ANKLE, -BALL).applyQuaternion(sole)), bend);
    }
    const shoulder = (side: number) => eye.worldToLocal(v3(side * SHOULDER_X, 0, 0).applyQuaternion(chest).add(chestAt));
    return { right: shoulder(1), left: shoulder(-1), down, drop };
  }

  private want(leg: Leg, mode: Mode, p: Player, pace: number, forward: THREE.Vector3, across: THREE.Vector3, drift: THREE.Vector3, turned: number, changed: boolean, dt: number): Foot {
    const { side, plant, foot } = leg;
    if (mode === "stand") {
      const home = { x: side * 0.125, z: -0.02 + side * 0.035 };
      if (changed) Object.assign(plant, { turn: 0, x: foot.x - home.x, z: foot.z - home.z, step: 1 });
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
    if (mode === "run") {
      const phase = (((p.stride / 2 + (side > 0 ? 0 : 0.5)) % 1) + 1) % 1;
      const { z, y, tip } = gait(phase, pace);
      const [c, s] = [Math.cos(this.heading), Math.sin(this.heading)];
      // Feet fall close to one line at speed, and apart when Pim runs sideways.
      const wide = side * lerp(0.09, 0.055, smoothstep(pace, 2, 9) * Math.abs(c));
      return { x: wide + z * s, z: z * c - 0.06, y, tip: tip * lerp(0.6, 1, Math.max(0, c)) };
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
      return { x: side * 0.09 + (side > 0 ? 0.3 : 0.26) * over * (1 - 0.6 * lead), y: (side > 0 ? 0.3 : 0.26) * over, z: lerp(-1.25, side > 0 ? 0.3 : 0.1, lead), tip: lerp(1.35, 0.1, lead) };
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
